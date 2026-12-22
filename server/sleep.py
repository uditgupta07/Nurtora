"""Running timers never count as completed sleep. All wall times are in India."""

import json
from typing import Literal

from fastapi import APIRouter, Request
from .auth import Input, cookie
from .storage import (
    account,
    audit,
    check,
    child_access,
    member_categories,
    record_access,
    session,
    stamp,
    state,
    uid,
)
from .family import valid_date
from datetime import datetime

router = APIRouter(prefix="/api/sleep")


class Start(Input):
    childId: str
    label: Literal["Nap", "Night sleep"]
    at: str | None = None


class Finish(Input):
    childId: str
    timerId: str
    discard: bool = False


def ensure_editor(db, req, child):
    user, family, role = account(db, cookie(req))
    child_access(db, family, child, user)
    check(record_access("sleep", role, True, True, member_categories(db, family, user)))
    return user


def elapsed(start, now):
    return int(
        (datetime.fromisoformat(now) - datetime.fromisoformat(start)).total_seconds()
        // 60
    )


@router.post("/start")
def start(payload: Start, req: Request):
    with session(req.app.state.db) as db:
        user = ensure_editor(db, req, payload.childId)
        now = stamp()
        at = payload.at or now
        check(
            valid_date(at, True) and 0 <= elapsed(at, now) < 1440,
            "Select a start within the last 24 hours.",
            422,
        )
        check(
            db.execute(
                "INSERT OR IGNORE INTO active_sleep VALUES(?,?,?,?,?)",
                (payload.childId, uid(), at, payload.label, user),
            ).rowcount,
            "There is already a timer. Refresh to see it.",
            409,
        )
        audit(db, user, "sleep.started")
        return state(db, cookie(req))


@router.post("/finish")
def finish(payload: Finish, req: Request):
    with session(req.app.state.db) as db:
        user = ensure_editor(db, req, payload.childId)
        timer = db.execute(
            "SELECT * FROM active_sleep WHERE child=? AND id=?",
            (payload.childId, payload.timerId),
        ).fetchone()
        check(
            timer,
            "This timer is no longer active. Refresh to see the latest entries.",
            409,
        )
        if not payload.discard:
            minutes = elapsed(timer["started"], stamp())
            check(
                minutes >= 1, "Wait a minute before saving or discard this timer.", 422
            )
            check(
                minutes <= 1440,
                "Over 24 hours have passed. Discard the timer and use a manual entry.",
                422,
            )
            db.execute(
                "INSERT INTO records(id,child,user,kind,at,title,data) VALUES(?,?,?,?,?,?,?)",
                (
                    uid(),
                    payload.childId,
                    user,
                    "sleep",
                    timer["started"],
                    timer["label"],
                    json.dumps({"minutes": minutes}),
                ),
            )
        db.execute("DELETE FROM active_sleep WHERE id=?", (payload.timerId,))
        audit(db, user, "sleep.discarded" if payload.discard else "sleep.logged")
        return state(db, cookie(req))
