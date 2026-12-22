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


def authorized_context(visible, child_id):
    """Project only the fields the local engine consumes from authorized state."""
    source = next(c for c in visible["children"] if c["id"] == child_id)
    profile = source["profile"]
    child = {
        "name": source["name"],
        "dob": source["dob"],
        "profile": {
            "interests": profile.get("interests", ""),
            "allergies": bool(profile.get("allergies")),
            "restrictions": bool(profile.get("restrictions")),
        },
    }
    prefs = visible["user"]["preferences"]
    remember = prefs.get("memoryEnabled") is True
    previous = (
        next(
            (m["answer"] for m in visible["messages"] if m["childId"] == child_id), None
        )
        if remember
        else None
    )
    history = (
        [{"answer": {k: previous[k] for k in ("topic", "steps") if k in previous}}]
        if previous
        else []
    )
    entries = [r for r in visible["records"] if r["childId"] == child_id]
    memory = (
        " ".join(r["title"] for r in entries if r["kind"] == "memory" and r["mine"])[
            :1000
        ]
        if remember
        else ""
    )
    routine = [
        {
            "kind": r["kind"],
            "at": r["at"],
            "title": r["title"] if r["kind"] == "activity" else "",
        }
        for r in entries
        if r["kind"] in {"activity", "sleep", "feed", "task", "diaper"}
    ][:30]
    return dict(
        child=child,
        history=history,
        records=routine,
        preferences={"lowDay": prefs.get("lowDay")},
        memory=memory,
    )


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
    context = authorized_context(visible, child_id)
    consent = "allowGemini" if visible["playProvider"] == "gemini" else "allowRemote"
    allow_remote = bool(
        not req.app.state.hosted
        and enabled
        and payload.allowRemote
        and visible["user"]["preferences"].get(consent) is True
        and role in {"owner", "parent"}
    )
    result = answer(
        payload.question,
        language=payload.language,
        style=payload.style,
        mode=payload.mode,
        **context,
        allow_remote=allow_remote,
    )
    with session(req.app.state.db) as db:
        check((user, family, role) == account(db, cookie(req)))
        child_access(db, family, child_id, user)
        check(
            visible["family"]["categories"] == member_categories(db, family, user),
            "Sharing permissions changed. Ask again with the latest access.",
            409,
        )
        current = state(db, cookie(req))
        check(
            context == authorized_context(current, child_id)
            and visible["user"]["revision"] == current["user"]["revision"]
            and (
                not allow_remote
                or db.execute(
                    "SELECT enabled FROM flags WHERE key='external_ai'"
                ).fetchone()[0]
            ),
            "Nora's context changed. Ask again with the latest settings.",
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
