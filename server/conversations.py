"""Private assistant threads. Never hold a DB transaction over a provider request."""

import json
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import Field

from .auth import Input, cookie
from .storage import (
    account,
    audit,
    check,
    child_access,
    member_categories,
    message_revision,
    session,
    stamp,
    state,
    throttle,
    uid,
)

router = APIRouter(prefix="/api")


class Prompt(Input):
    childId: str
    question: str = Field(min_length=1, max_length=4000)
    mode: Literal["chat", "myth"] = "chat"
    style: str = Field(default="Quick answer", max_length=60)
    language: str = Field(default="English", max_length=40)
    allowRemote: bool = False


class Feedback(Input):
    revision: str | None = None
    saved: bool | None = None
    feedback: str | None = Field(default=None, max_length=240)


@router.post("/nora")
def ask(payload: Prompt, req: Request):
    from .nora import answer

    check(payload.question.strip(), "Write a question first.", 422)
    child_id = payload.childId
    with session(req.app.state.db, readonly=True) as db:
        user, family, role = account(db, cookie(req))
        child_access(db, family, child_id, user)
        visible = state(db, cookie(req))
        enabled = db.execute(
            "SELECT enabled FROM flags WHERE key='external_ai'"
        ).fetchone()[0]
    throttle(req.app.state.db, "assistant", user, 30, 60)
    child = next(c for c in visible["children"] if c["id"] == child_id)
    child["allergies"] = child["profile"]["allergies"]
    prefs = visible["user"]["preferences"]
    remember = prefs.get("memoryEnabled") is True
    messages = [m for m in visible["messages"] if m["childId"] == child_id]
    entries = [r for r in visible["records"] if r["childId"] == child_id]
    history = messages[:8] if remember else []
    memory = (
        " ".join(r["title"] for r in entries if r["kind"] == "memory")[:1000]
        if remember
        else ""
    )
    routine = [
        r
        for r in entries
        if r["kind"] in {"activity", "sleep", "feed", "task", "diaper"}
    ][:30]
    result = answer(
        payload.question,
        child,
        language=payload.language,
        style=payload.style,
        mode=payload.mode,
        history=history,
        records=routine,
        preferences=prefs,
        memory=memory,
        allow_remote=bool(
            not req.app.state.hosted
            and enabled
            and payload.allowRemote
            and prefs.get("allowRemote") is True
            and role in {"owner", "parent"}
        ),
    )
    with session(req.app.state.db) as db:
        check((user, family, role) == account(db, cookie(req)))
        child_access(db, family, child_id, user)
        check(
            visible["family"]["categories"] == member_categories(db, family, user),
            "Sharing permissions changed. Ask again with the latest access.",
            409,
        )
        db.execute(
            """INSERT INTO messages(id,child,user,at,question,answer,mode,style,language)
                      VALUES(?,?,?,?,?,?,?,?,?)""",
            (
                uid(),
                child_id,
                user,
                stamp(),
                payload.question.strip(),
                json.dumps(result),
                payload.mode,
                payload.style,
                payload.language,
            ),
        )
        audit(db, user, "assistant.response")
        return state(db, cookie(req))


def own_message(db, token, id):
    user, family, _ = account(db, token)
    row = db.execute(
        """SELECT m.id,m.edit_version,m.saved,m.feedback,m.child FROM messages m JOIN children c ON c.id=m.child
                      WHERE m.id=? AND m.user=? AND c.family=?""",
        (id, user, family),
    ).fetchone()
    check(row, "Message unavailable.", 404)
    child_access(db, family, row["child"], user)
    return user, row


@router.patch("/messages/{id}")
def mark(id: str, payload: Feedback, req: Request):
    with session(req.app.state.db) as db:
        user, row = own_message(db, cookie(req), id)
        check(
            payload.revision == message_revision(row),
            "This answer changed. Review the latest bookmark and feedback before trying again.",
            409,
        )
        db.execute(
            "UPDATE messages SET edit_version=edit_version+1,saved=?,feedback=? WHERE id=?",
            (
                row["saved"] if payload.saved is None else payload.saved,
                row["feedback"] if payload.feedback is None else payload.feedback,
                id,
            ),
        )
        audit(db, user, "assistant.feedback")
        return state(db, cookie(req))


@router.delete("/messages/{id}")
def forget(id: str, req: Request, revision: str | None = None):
    with session(req.app.state.db) as db:
        user, row = own_message(db, cookie(req), id)
        check(
            revision == message_revision(row),
            "This answer changed. Review it before deleting.",
            409,
        )
        db.execute("DELETE FROM messages WHERE id=?", (id,))
        audit(db, user, "assistant.deleted")
        return state(db, cookie(req))
