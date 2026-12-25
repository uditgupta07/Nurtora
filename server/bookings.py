"""Simulated appointments. All transitions run inside the caller's immediate transaction."""

import json
from datetime import datetime
from typing import Literal
from .auth import Input
from .storage import check, stamp, revision

SLOTS = {
    "baby": ["09:00", "11:30", "15:00"],
    "food": ["10:00", "12:00", "17:00"],
    "emotions": ["09:30", "14:00", "16:30"],
    "movement": ["11:00", "15:30", "17:30"],
    "family": ["10:30", "13:30", "16:00"],
    "language": ["10:00", "12:30", "16:30"],
}
LEADS = (-1, 0, 15, 30, 60, 1440)
TERMINAL = {"declined", "cancelled", "completed"}


class Decision(Input):
    revision: str
    action: Literal[
        "accept",
        "decline",
        "propose",
        "complete",
        "confirm",
        "cancel",
        "request",
        "feedback",
    ]
    at: str | None = None
    feedback: str | None = None


def status(data):
    return "cancelled" if data.get("cancelled") else data.get("status", "requested")


def queue(db):
    for row in db.execute("SELECT * FROM records WHERE kind='booking' ORDER BY at"):
        d = json.loads(row["data"])
        if d.get("expert") in SLOTS and status(d) not in TERMINAL:
            yield row, d


def operator_view(db):
    return [
        dict(
            id=r["id"],
            revision=revision(r),
            expert=d["expert"],
            hours=SLOTS[d["expert"]],
            at=r["at"],
            status=status(d),
            proposed=d.get("proposed"),
        )
        for r, d in queue(db)
    ]


def available(db, child, expert, at, exclude=None):
    try:
        valid = (
            datetime.strptime(at, "%Y-%m-%dT%H:%M").isoformat(timespec="minutes") == at
        )
    except (ValueError, TypeError):
        valid = False
    check(
        valid and at > stamp() and at[11:] in SLOTS[expert],
        "Choose a future sample slot in India time.",
        422,
    )
    for row, d in queue(db):
        if row["id"] != exclude and (row["child"] == child or d["expert"] == expert):
            check(
                at not in (row["at"], d.get("proposed")),
                "Sample slot already reserved. Choose another time.",
                409,
            )


def request_slot(db, child, at, data):
    expert = data.get("expert")
    check(
        isinstance(expert, str) and expert in SLOTS and data.get("demo") is True,
        "Choose a demo profile.",
        422,
    )
    check(
        set(data) <= {"expert", "topic", "demo", "remindBefore"},
        "Booking decisions require the correct role.",
    )
    topic = data.get("topic", "")
    check(
        isinstance(topic, str) and len(topic) <= 300,
        "Use a short fictional topic.",
        422,
    )
    available(db, child, expert, at)
    return dict(data, status="requested", subtitle="Simulated booking · requested")


def decide(db, row, decision, *, operator):
    check(row is not None and row["kind"] == "booking", "Booking unavailable.", 404)
    check(
        revision(row) == decision.revision,
        "Booking changed. Refresh before continuing.",
        409,
    )
    d = json.loads(row["data"])
    current = status(d)
    action = decision.action
    at = row["at"]
    expert = d["expert"]
    check(
        action
        in (
            {"accept", "decline", "propose", "complete"}
            if operator
            else {"confirm", "cancel", "request", "feedback"}
        )
    )
    check(
        (decision.at is None) == (action not in {"propose", "request"}),
        "Unexpected or missing time.",
        422,
    )
    check(
        (decision.feedback is None) == (action != "feedback"),
        "Unexpected or missing feedback.",
        422,
    )
    confirmed = current in {"accepted", "rescheduled"}
    active = current not in TERMINAL
    if action == "feedback":
        check(
            current == "completed" and 0 < len(decision.feedback.strip()) <= 300,
            "Feedback unavailable.",
            409,
        )
        d["feedback"] = decision.feedback.strip()
        target = current
    elif action == "cancel" and active:
        target = "cancelled"
    elif action == "decline" and current in {"requested", "reschedule proposed"}:
        target = "declined"
    elif action == "complete" and confirmed and at <= stamp():
        target = "completed"
    elif action == "accept" and current == "requested":
        available(db, row["child"], expert, at, row["id"])
        target = "accepted"
    elif action == "confirm" and current == "reschedule proposed":
        at = d["proposed"]
        available(db, row["child"], expert, at, row["id"])
        target = "rescheduled"
    elif action in {"propose", "request"} and active:
        check(
            decision.at != at and decision.at != d.get("proposed"),
            "Choose a different slot.",
            422,
        )
        available(db, row["child"], expert, decision.at, row["id"])
        if action == "propose":
            check(
                current != "reschedule proposed", "Wait for the parent response.", 409
            )
            d["proposed"] = decision.at
            target = "reschedule proposed"
        else:
            at = decision.at
            target = "requested"
    else:
        check(False, "This action is unavailable for the current booking.", 409)
    if target != "reschedule proposed":
        d.pop("proposed", None)
    d.update(status=target, subtitle="Simulated booking · " + target)
    db.execute(
        "UPDATE records SET at=?,data=?,edit_version=edit_version+1 WHERE id=?",
        (at, json.dumps(d), row["id"]),
    )
