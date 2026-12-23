"""Scoped family data, including the shared timeline and private journals."""

import json
import secrets
from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, Request, Response
from pydantic import Field

from .auth import Code, Input, Name, cookie, limit
from .catalogue import check_link
from .storage import (
    CARE_CATEGORIES,
    KINDS,
    account,
    audit,
    check,
    child_access,
    digest,
    instant,
    grant_revision,
    scoped_ids,
    settings_revision,
    member_categories,
    note_grants,
    note_visible,
    record_access,
    revision,
    session,
    set_plan,
    stamp,
    state,
    uid,
)

router = APIRouter(prefix="/api")


class UserPatch(Input):
    revision: str | None = None
    name: Name | None = None
    preferences: dict | None = None


class Child(Input):
    name: Name
    dob: str
    profile: dict = Field(default_factory=dict)


class ChildPatch(Input):
    revision: str | None = None
    name: Name | None = None
    dob: str | None = None
    profile: dict | None = None


class NoteSharing(Input):
    noteReaders: list[str] | None = None


class Record(NoteSharing):
    requestId: str | None = Field(default=None, pattern=r"^[a-f0-9]{32}$")
    childId: str
    kind: str
    at: str | None = None
    title: str = Field(min_length=1, max_length=2000)
    data: dict = Field(default_factory=dict)


class RecordPatch(NoteSharing):
    revision: str | None = None
    at: str | None = None
    title: str | None = Field(default=None, min_length=1, max_length=2000)
    data: dict | None = None


class Invite(Input):
    role: Literal["parent", "caregiver", "viewer"]
    childId: str | None = None
    childIds: list[str] | None = None
    expires: str | None = None
    categories: list[str] | None = Field(default=None, max_length=len(CARE_CATEGORIES))


class AccessPatch(Input):
    childIds: list[str] | None = None
    categories: list[str] | None = Field(max_length=len(CARE_CATEGORIES))
    revision: str


class Join(Input):
    code: Code


class Subscription(Input):
    revision: str | None = None
    plan: Literal["Free", "Premium", "Family"]
    cycle: Literal["monthly", "annual"] = "monthly"
    trial: bool = False
    coupon: str = Field(default="", max_length=30)


def safe_json(obj, depth=0):
    check(depth <= 5, "Too many nested fields.", 422)
    if isinstance(obj, dict):
        for key, value in obj.items():
            check(
                key not in {"__proto__", "constructor", "prototype"},
                "Invalid field.",
                422,
            )
            safe_json(value, depth + 1)
    elif isinstance(obj, list):
        for value in obj:
            safe_json(value, depth + 1)
    if depth == 0:
        try:
            body = json.dumps(obj, ensure_ascii=False, allow_nan=False)
            check(len(body.encode()) <= 8192, "Please enter less text.", 413)
            return body
        except ValueError:
            check(False, "Invalid data.", 422)


def valid_date(value, with_time=False):
    try:
        fmt = "%Y-%m-%dT%H:%M" if with_time else "%Y-%m-%d"
        return datetime.strptime(value, fmt).strftime(fmt) == value
    except ValueError:
        return False


def validate_fields(data, kind):
    # All user-visible fields are plain values. Only named string lists cross
    # the API boundary. React callers must never receive a map where text is expected.
    for key, value in data.items():
        if key in {"ingredients", "items"} and kind == "record":
            check(
                isinstance(value, list)
                and len(value) <= 160
                and all(isinstance(v, str) and len(v) <= 256 for v in value),
                "Provide a list of names.",
                422,
            )
        else:
            check(
                value is None or isinstance(value, (str, bool, int, float)),
                "Use simple field values.",
                422,
            )
        if key in {
            "note",
            "subtitle",
            "assignee",
            "since",
            "questions",
            "feedback",
            "title",
            "diet",
            "restrictions",
            "sleep",
            "interests",
            "language",
            "languages",
            "country",
            "region",
            "goals",
            "recipe",
            "recipeVersion",
            "activity",
            "category",
            "lesson",
            "guide",
            "week",
            "day",
            "budget",
            "family",
        }:
            check(isinstance(value, str), "Use text for this field.", 422)
        if key in {"dark", "large", "reduce", "done", "memoryEnabled", "allowRemote"}:
            check(isinstance(value, bool), "Choose yes or no.", 422)
        if key == "icon":
            check(isinstance(value, str) and value in KINDS, "Unrecognized icon.", 422)
        if key == "mealSlot":
            check(
                value in ("", "Breakfast", "Lunch", "Dinner"), "Unknown meal slot.", 422
            )


@router.get("/state")
def current(req: Request):
    with session(req.app.state.db, readonly=True) as db:
        return state(db, cookie(req))


class Handover(Input):
    childId: str
    revision: str | None
    text: str = Field(max_length=1200)


@router.post("/handover")
def update_handover(payload: Handover, req: Request):
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        child = payload.childId
        child_access(db, family, child, user)
        # The existing Schedule & handover grant allows shared task edits.
        check(
            record_access(
                "task", role, False, True, member_categories(db, family, user)
            )
        )
        current = db.execute(
            "SELECT revision FROM handovers WHERE child=?", (child,)
        ).fetchone()
        check(
            payload.revision == (current["revision"] if current else None),
            "The handover changed. Compare the latest note with your draft.",
            409,
        )
        db.execute(
            """INSERT INTO handovers(child,author,body,updated,revision) VALUES(?,?,?,?,?)
               ON CONFLICT(child) DO UPDATE SET author=excluded.author,body=excluded.body,
               updated=excluded.updated,revision=excluded.revision""",
            (child, user, payload.text.strip(), stamp(), uid()),
        )
        audit(db, user, "handover.updated")
        return state(db, cookie(req))


@router.get("/export")
def export(req: Request, response: Response):
    with session(req.app.state.db) as db:
        user, _, _ = account(db, cookie(req))
        data = state(db, cookie(req))
        data.pop("recipes", None)
        data["consent"] = [
            dict(row)
            for row in db.execute(
                "SELECT purpose,version,granted,created FROM consent_events WHERE user=?",
                (user,),
            )
        ]
        audit(db, user, "workspace.export")
        response.headers["Content-Disposition"] = (
            f'attachment; filename="nurtora-{stamp()[:10]}.json"'
        )
        return data


@router.patch("/user")
def change_user(payload: UserPatch, req: Request):
    with session(req.app.state.db) as db:
        user, _, _ = account(db, cookie(req))
        current = db.execute(
            "SELECT id,settings_version FROM users WHERE id=?", (user,)
        ).fetchone()
        check(
            payload.revision == settings_revision(current),
            "Your settings changed elsewhere. Reopen settings before saving.",
            409,
        )
        if payload.name:
            db.execute("UPDATE users SET name=? WHERE id=?", (payload.name, user))
            db.execute(
                "UPDATE families SET name=? WHERE owner=?",
                (payload.name + "’s family", user),
            )
        if payload.preferences is not None:
            check(
                not (
                    req.app.state.hosted
                    and (
                        payload.preferences.get("allowRemote")
                        or payload.preferences.get("allowGemini")
                    )
                ),
                "Online planning is disabled in this demo.",
            )
            validate_fields(payload.preferences, "preferences")
            old = json.loads(
                db.execute(
                    "SELECT preferences FROM users WHERE id=?", (user,)
                ).fetchone()[0]
            )
            for key in ("memoryEnabled", "allowRemote", "allowGemini"):
                if (
                    key in payload.preferences
                    and old.get(key) != payload.preferences[key]
                ):
                    check(
                        isinstance(payload.preferences[key], bool),
                        "Choose yes or no.",
                        422,
                    )
                    db.execute(
                        """INSERT INTO consent_events(user,purpose,version,granted,created)
                            VALUES(?,?,'local-1',?,?)""",
                        (user, key, payload.preferences[key], instant()),
                    )
            db.execute(
                "UPDATE users SET preferences=? WHERE id=?",
                (safe_json(old | payload.preferences), user),
            )
        return state(db, cookie(req))


def store_child(db, family, id, name, dob, profile):
    today = date.fromisoformat(stamp()[:10])
    check(
        valid_date(dob)
        and dob <= stamp()[:10]
        and today.year - int(dob[:4]) - (stamp()[5:10] < dob[5:]) <= 18,
        "Choose a birth date from age 0 through 18.",
        422,
    )
    allergies = profile.pop("allergies", [])
    validate_fields(profile, "profile")
    check(
        isinstance(allergies, list)
        and len(allergies) <= 100
        and all(isinstance(a, str) and 0 < len(a.strip()) <= 100 for a in allergies),
        "Enter allergies as separate names.",
        422,
    )
    if id:
        db.execute(
            "UPDATE children SET edit_version=edit_version+1,name=?,dob=?,profile=? WHERE family=? AND id=?",
            (name, dob, safe_json(profile), family, id),
        )
        db.execute("DELETE FROM allergies WHERE child=?", (id,))
    else:
        id = uid()
        db.execute(
            "INSERT INTO children(id,family,name,dob,profile) VALUES(?,?,?,?,?)",
            (id, family, name, dob, safe_json(profile)),
        )
    db.executemany(
        "INSERT OR IGNORE INTO allergies VALUES(?,?)",
        [(id, a.strip()) for a in allergies],
    )


@router.post("/children")
def new_child(payload: Child, req: Request):
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        check(role in {"owner", "parent"})
        store_child(db, family, None, payload.name, payload.dob, payload.profile)
        audit(db, user, "child.added")
        return state(db, cookie(req))


@router.patch("/children/{id}")
def change_child(id: str, payload: ChildPatch, req: Request):
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        check(role in {"owner", "parent"})
        child = next(
            (c for c in state(db, cookie(req))["children"] if c["id"] == id), None
        )
        check(child, "Child unavailable.", 404)
        check(
            payload.revision == child["revision"],
            "Another parent updated this profile. Reopen it before making changes.",
            409,
        )
        store_child(
            db,
            family,
            id,
            payload.name or child["name"],
            payload.dob or child["dob"],
            child["profile"] | (payload.profile or {}),
        )
        audit(db, user, "child.updated")
        return state(db, cookie(req))


@router.delete("/children/{id}")
def remove_child(id: str, req: Request, revision: str | None = None):
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        check(role == "owner")
        child_access(db, family, id, user)
        child = next(c for c in state(db, cookie(req))["children"] if c["id"] == id)
        check(
            revision == child["revision"],
            "Another parent updated this profile. Reopen it before deleting.",
            409,
        )
        # A pending invitation must still match the exact selection the owner made.
        db.execute(
            """DELETE FROM invitations WHERE family=? AND
            (scope=? OR ? IN (SELECT value FROM json_each(siblings)))""",
            (family, id, id),
        )
        for grant in db.execute(
            """SELECT * FROM members WHERE family=? AND
            (scope=? OR ? IN (SELECT value FROM json_each(siblings)))""",
            (family, id, id),
        ).fetchall():
            remaining = [key for key in scoped_ids(grant) if key != id]
            if remaining:
                db.execute(
                    """UPDATE members SET scope=?,siblings=?,grant_id=?
                    WHERE family=? AND user=?""",
                    (
                        remaining[0],
                        json.dumps(remaining[1:]),
                        uid(),
                        family,
                        grant["user"],
                    ),
                )
            # The last scoped child cascades the membership deletion.
        db.execute("DELETE FROM children WHERE id=? AND family=?", (id, family))
        audit(db, user, "child.deleted")
        return state(db, cookie(req))


def validate_record(db, child, kind, title, data, at):
    check(kind in KINDS, "Unknown record type.", 422)
    check(valid_date(at, True), "Use YYYY-MM-DDTHH:mm in India time.", 422)
    check(title.strip(), "Please add a title.", 422)
    validate_fields(data, "record")
    bounds = {"kg": (0.01, 500), "cm": (1, 275), "headCm": (1, 150)}
    if kind == "growth":
        check(
            any(data.get(k) not in (None, "") for k in bounds),
            "Add at least one measurement.",
            422,
        )
        dob = db.execute("SELECT dob FROM children WHERE id=?", (child,)).fetchone()[
            "dob"
        ]
        check(
            dob <= at[:10] and at <= stamp(),
            "Use a measurement date from birth through now.",
            422,
        )
    for key in {
        "sleep": ["minutes"],
        "feed": ["ml"],
        "growth": list(bounds),
        "expense": ["amount"],
    }.get(kind, []):
        if key in data and data[key] not in (None, ""):
            try:
                number = float(data[key])
                check(
                    not isinstance(data[key], bool) and 0 <= number <= 1e9,
                    "Enter a non-negative number.",
                    422,
                )
                if kind == "growth":
                    low, high = bounds[key]
                    check(
                        low <= number <= high,
                        "Check the measurement and its unit.",
                        422,
                    )
                    data[key] = number
            except (ValueError, TypeError, OverflowError):
                check(False, "Enter a valid number.", 422)
    return safe_json(data)


class RoutineItem(Input):
    title: str = Field(min_length=1, max_length=250)
    time: str
    icon: str = "task"
    subtitle: str = Field(default="", max_length=250)
    assignee: str = Field(default="", max_length=64)
    mealSlot: Literal["Breakfast", "Lunch", "Dinner", ""] = ""


class Routine(Input):
    childId: str
    day: str
    items: list[RoutineItem] = Field(min_length=1, max_length=24)


@router.post("/routines")
def create_routine(payload: Routine, req: Request):
    """Install a complete plan or none. Never replace an existing family schedule."""
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        child_access(db, family, payload.childId, user)
        check(
            record_access("task", role, True, True, member_categories(db, family, user))
        )
        check(valid_date(payload.day), "Choose a valid day.", 422)
        check(
            not db.execute(
                "SELECT 1 FROM records WHERE child=? AND kind='task' AND at BETWEEN ? AND ?",
                (payload.childId, payload.day + "T00:00", payload.day + "T23:59"),
            ).fetchone(),
            "A routine already exists for that day. Open the calendar to edit it.",
            409,
        )
        for item in payload.items:
            at = payload.day + "T" + item.time
            data = item.model_dump(exclude={"title", "time"})
            data["done"] = False
            if item.mealSlot:
                data["subtitle"] = ""
            db.execute(
                "INSERT INTO records(id,child,user,kind,at,title,data) VALUES (?,?,?,?,?,?,?)",
                (
                    uid(),
                    payload.childId,
                    user,
                    "task",
                    at,
                    item.title.strip(),
                    validate_record(db, payload.childId, "task", item.title, data, at),
                ),
            )
        audit(db, user, "routine.created")
        return state(db, cookie(req))


def save_sharing(db, payload, role, family, child, kind, record):
    if "noteReaders" not in payload.model_fields_set:
        return
    check(role == "owner")
    check(kind == "note", "Only notes support individual sharing.", 422)
    readers = payload.noteReaders
    if readers is not None:
        eligible = note_grants(db, family, child)
        check(
            set(readers) <= set(eligible.values()),
            "Access changed. Review who can see this note.",
            409,
        )
        readers = json.dumps(sorted(set(readers)))
    db.execute(
        """INSERT INTO note_sharing(record, readers) VALUES (?,?)
        ON CONFLICT(record) DO UPDATE SET readers=excluded.readers, version=version+1
        WHERE readers IS NOT excluded.readers""",
        (record, readers),
    )


def check_schedule_duplicate(db, child, kind, at, title, data, exclude=None):
    # Called inside the same immediate transaction as the write. A retry can
    # arrive even after someone completed the original reminder.
    if kind not in {"reminder", "appointment"}:
        return

    def details(values):
        return {k: v for k, v in values.items() if k != "done" and v != ""}

    for row in db.execute(
        "SELECT id, data FROM records WHERE child=? AND kind=? AND at=? AND title=?",
        (child, kind, at, title.strip()),
    ):
        if row["id"] != exclude:
            check(
                details(json.loads(row["data"])) != details(data),
                "This entry already exists. Check the family calendar.",
                409,
            )


@router.post("/records")
def new_record(payload: Record, req: Request):
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        child_access(db, family, payload.childId, user)
        check(
            record_access(
                payload.kind, role, True, True, member_categories(db, family, user)
            )
        )
        at = payload.at or stamp()
        data = validate_record(
            db, payload.childId, payload.kind, payload.title, payload.data, at
        )
        check_link(db, payload.kind, payload.data)
        if payload.requestId:
            # Recheck authorization before lookup and return only fresh state.
            token = digest(payload.requestId)
            fingerprint = digest(
                json.dumps(payload.model_dump(exclude_unset=True), sort_keys=True)
            )
            receipt = db.execute(
                """SELECT fingerprint, edit_version FROM record_receipts
                   LEFT JOIN records ON records.id=record_receipts.record
                   WHERE actor=? AND record_receipts.child=? AND token=?""",
                (user, payload.childId, token),
            ).fetchone()
            if receipt:
                check(
                    receipt["fingerprint"] == fingerprint
                    and receipt["edit_version"] == 0,
                    "This entry was already saved. Check History before making changes.",
                    409,
                )
                return state(db, cookie(req))
        check_schedule_duplicate(
            db, payload.childId, payload.kind, at, payload.title, payload.data
        )
        record = uid()
        db.execute(
            "INSERT INTO records(id,child,user,kind,at,title,data) VALUES(?,?,?,?,?,?,?)",
            (
                record,
                payload.childId,
                user,
                payload.kind,
                at,
                payload.title.strip(),
                data,
            ),
        )
        save_sharing(db, payload, role, family, payload.childId, payload.kind, record)
        if payload.requestId:
            db.execute(
                "INSERT INTO record_receipts(actor,child,token,fingerprint,record) VALUES(?,?,?,?,?)",
                (user, payload.childId, token, fingerprint, record),
            )
        audit(db, user, "entry.added")
        return state(db, cookie(req))


def editable(db, cookie_value, id, expected):
    user, family, role = account(db, cookie_value)
    row = db.execute(
        """SELECT r.*,s.readers,s.version sharing_version FROM records r JOIN children c ON c.id=r.child
                        LEFT JOIN note_sharing s ON s.record=r.id
                        WHERE r.id=? AND c.family=?""",
        (id, family),
    ).fetchone()
    check(
        row
        and (
            row["readers"] is None
            or note_visible(row, role, note_grants(db, family, row["child"]).get(user))
        )
        and record_access(
            row["kind"],
            role,
            row["user"] == user,
            True,
            member_categories(db, family, user),
        ),
        "Record unavailable.",
        404,
    )
    child_access(db, family, row["child"], user)
    check(
        expected == revision(row),
        "Another caregiver changed this entry. Reopen the latest version to edit it.",
        409,
    )
    return user, family, role, row


@router.patch("/records/{id}")
def change_record(id: str, payload: RecordPatch, req: Request):
    with session(req.app.state.db) as db:
        user, family, role, row = editable(db, cookie(req), id, payload.revision)
        title, at = payload.title or row["title"], payload.at or row["at"]
        previous = json.loads(row["data"])
        merged = previous | (payload.data or {})
        check_link(db, row["kind"], merged, previous)
        if row["kind"] == "task" and merged.get("mealSlot"):
            merged["subtitle"] = ""
        data = validate_record(
            db,
            row["child"],
            row["kind"],
            title,
            {k: v for k, v in merged.items() if v is not None},
            at,
        )
        if (title.strip(), at) != (row["title"], row["at"]) or any(
            key != "done" and value != previous.get(key)
            for key, value in (payload.data or {}).items()
        ):
            check_schedule_duplicate(
                db, row["child"], row["kind"], at, title, json.loads(data), id
            )
        db.execute(
            "UPDATE records SET edit_version=edit_version+1,title=?,at=?,data=? WHERE id=?",
            (title.strip(), at, data, id),
        )
        save_sharing(db, payload, role, family, row["child"], row["kind"], id)
        audit(db, user, "entry.updated")
        return state(db, cookie(req))


@router.delete("/records/{id}")
def remove_record(id: str, req: Request, revision: str | None = None):
    with session(req.app.state.db) as db:
        user, _, _, _ = editable(db, cookie(req), id, revision)
        db.execute("DELETE FROM records WHERE id=?", (id,))
        audit(db, user, "entry.deleted")
        return state(db, cookie(req))


@router.post("/subscription")
def subscription(payload: Subscription, req: Request):
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        check(role == "owner")
        set_plan(
            db,
            family,
            payload.plan,
            payload.cycle,
            payload.revision,
            payload.coupon.strip().upper(),
            payload.trial,
        )
        audit(db, user, "demo.plan.changed")
        return state(db, cookie(req))


def checked_categories(categories, role):
    if categories is None:
        return None
    check(
        role in {"caregiver", "viewer"},
        "Parent access covers all care categories.",
        422,
    )
    check(
        len(set(categories)) == len(categories)
        and set(categories) <= CARE_CATEGORIES.keys(),
        "Choose valid, distinct care categories.",
        422,
    )
    return json.dumps(sorted(categories))


def checked_scope(db, family, user, role, ids):
    if ids is None:
        return None, "[]"
    check(role != "parent", "Parent access covers the entire family.", 422)
    check(
        ids and len(set(ids)) == len(ids), "Select one or more distinct children.", 422
    )
    for child in ids:
        child_access(db, family, child, user)
    return ids[0], json.dumps(ids[1:])


@router.delete("/invitations/{id}")
def cancel_invitation(id: str, req: Request):
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        check(role == "owner")
        check(
            db.execute(
                """DELETE FROM invitations WHERE public_id=? AND family=?
            AND valid_until>? AND (expires IS NULL OR expires>=?)""",
                (id, family, instant(), stamp()[:10]),
            ).rowcount,
            "This invitation is no longer pending. Check family members for accepted invitations.",
            404,
        )
        audit(db, user, "invite.cancelled")
        return state(db, cookie(req))


@router.post("/invite")
def invite(payload: Invite, req: Request):
    code = secrets.token_urlsafe(18)
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        check(role == "owner")
        check(
            db.execute("SELECT enabled FROM flags WHERE key='new_invites'").fetchone()[
                0
            ],
            "Invites are paused.",
        )
        check(
            not (
                payload.childId is not None and "childIds" in payload.model_fields_set
            ),
            "Choose one child selection format.",
            422,
        )
        ids = [payload.childId] if payload.childId is not None else payload.childIds
        scope, siblings = checked_scope(db, family, user, payload.role, ids)
        if payload.expires:
            check(
                valid_date(payload.expires) and payload.expires >= stamp()[:10],
                "Choose today or later.",
                422,
            )
        db.execute(
            """INSERT INTO invitations(digest,family,role,expires,valid_until,scope,siblings,public_id,categories)
               VALUES(?,?,?,?,?,?,?,?,?)""",
            (
                digest(code),
                family,
                payload.role,
                payload.expires or None,
                instant() + 86400,
                scope,
                siblings,
                uid(),
                checked_categories(payload.categories, payload.role),
            ),
        )
        audit(db, user, "invite.created")
        return dict(state(db, cookie(req)), inviteCode=code)


@router.post("/join")
def join(payload: Join, req: Request):
    limit(req, "join")
    with session(req.app.state.db) as db:
        user, _, _ = account(db, cookie(req))
        code = digest(payload.code)
        row = db.execute(
            """SELECT * FROM invitations WHERE digest=? AND valid_until>?
                         AND (expires IS NULL OR expires>=?)""",
            (code, instant(), stamp()[:10]),
        ).fetchone()
        check(row, "Invalid or expired invitation.", 404)
        check(
            not db.execute(
                "SELECT 1 FROM families WHERE owner=? AND id=?", (user, row["family"])
            ).fetchone(),
            "This is your own family.",
            409,
        )
        db.execute("DELETE FROM invitations WHERE digest=?", (code,))
        db.execute(
            """INSERT INTO members(family,user,role,expires,scope,siblings,grant_id,categories) VALUES(?,?,?,?,?,?,?,?)
               ON CONFLICT(family,user) DO UPDATE SET role=excluded.role,expires=excluded.expires,
               scope=excluded.scope,siblings=excluded.siblings,grant_id=excluded.grant_id,categories=excluded.categories""",
            (
                row["family"],
                user,
                row["role"],
                row["expires"],
                row["scope"],
                row["siblings"],
                uid(),
                row["categories"],
            ),
        )
        db.execute("UPDATE users SET active_family=? WHERE id=?", (row["family"], user))
        audit(db, user, "invite.accepted")
        return state(db, cookie(req))


@router.patch("/members/{id}/access")
def change_access(id: str, payload: AccessPatch, req: Request):
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        check(role == "owner" and user != id)
        row = db.execute(
            """SELECT * FROM members WHERE family=? AND user=? AND role IN ('caregiver','viewer')
               AND (expires IS NULL OR expires>=?)""",
            (family, id, stamp()[:10]),
        ).fetchone()
        check(row, "Member unavailable.", 404)
        check(
            payload.revision == grant_revision(row),
            "This person's access has changed. Reopen their sharing settings.",
            409,
        )
        scope, siblings = (row["scope"], row["siblings"])
        if "childIds" in payload.model_fields_set:
            scope, siblings = checked_scope(
                db, family, user, row["role"], payload.childIds
            )
        db.execute(
            "UPDATE members SET categories=?,scope=?,siblings=?,grant_id=? WHERE family=? AND user=?",
            (
                checked_categories(payload.categories, row["role"]),
                scope,
                siblings,
                uid(),
                family,
                id,
            ),
        )
        audit(db, user, "member.access.updated")
        return state(db, cookie(req))


@router.delete("/members/{id}")
def revoke(id: str, req: Request, revision: str | None = None):
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        check(role == "owner" and user != id)
        row = db.execute(
            "SELECT * FROM members WHERE family=? AND user=?", (family, id)
        ).fetchone()
        check(row, "Member unavailable.", 404)
        check(
            revision == grant_revision(row),
            "Access changed. Review the latest permissions before revoking.",
            409,
        )
        db.execute("DELETE FROM members WHERE family=? AND user=?", (family, id))
        audit(db, user, "member.revoked")
        return state(db, cookie(req))


@router.post("/leave")
def leave(req: Request):
    with session(req.app.state.db) as db:
        user, family, role = account(db, cookie(req))
        check(role != "owner", "You own this family.", 409)
        db.execute("DELETE FROM members WHERE family=? AND user=?", (family, user))
        db.execute("UPDATE users SET active_family=NULL WHERE id=?", (user,))
        audit(db, user, "member.left")
        return state(db, cookie(req))
