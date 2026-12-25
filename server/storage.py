"""SQLite repository. Always resolve current family via an active membership."""

import json
import secrets
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path

from fastapi import HTTPException
from .catalogue import catalogue
from .nora_providers import provider_name

ROOT = Path(__file__).resolve().parents[1]
IST = timezone(timedelta(hours=5, minutes=30))
PRIVATE = {"memory", "wellbeing"}
PARENT_ONLY = {
    "growth",
    "observation",
    "expense",
    "booking",
    "vaccine",
    "journal",
    "milestone",
}
KINDS = (
    PRIVATE
    | PARENT_ONLY
    | {
        "feed",
        "sleep",
        "diaper",
        "activity",
        "mood",
        "note",
        "reminder",
        "appointment",
        "task",
        "announcement",
        "plan",
        "favorite",
        "food",
        "lesson",
        "grocery",
        "inventory",
        "tip",
        "checklist",
    }
)

CARE_CATEGORIES = {
    "feeding": {"feed", "plan", "favorite", "food", "grocery", "inventory"},
    "sleep": {"sleep"},
    "daily": {"diaper", "mood", "note"},
    "activities": {"activity", "lesson", "tip"},
    "schedule": {"task", "reminder", "appointment", "checklist", "announcement"},
}
CATEGORY_FOR_KIND = {
    kind: category for category, kinds in CARE_CATEGORIES.items() for kind in kinds
}


def uid():
    return secrets.token_hex(16)


def digest(value):
    return sha256(value.encode()).hexdigest()


def instant():
    return int(time.time())


def stamp():
    return datetime.now(IST).strftime("%Y-%m-%dT%H:%M")


def check(ok, error="Access denied", status=403):
    if not ok:
        raise HTTPException(status, error)


def audit(db, actor, action):
    db.execute(
        "INSERT INTO audit(actor,action,created) VALUES(?,?,?)",
        (actor, action, instant()),
    )


def initialize(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with session(path, initialize=True) as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.execute(
            "CREATE TABLE IF NOT EXISTS migrations (file TEXT PRIMARY KEY, applied INTEGER)"
        )
        for file in sorted(Path(__file__).with_name("migrations").glob("*.sql")):
            if not db.execute(
                "SELECT 1 FROM migrations WHERE file=?", (file.name,)
            ).fetchone():
                db.executescript("BEGIN IMMEDIATE;\n" + file.read_text(encoding="utf8"))
                db.execute("INSERT INTO migrations VALUES(?,?)", (file.name, instant()))
                db.commit()


@contextmanager
def session(path, *, initialize=False, readonly=False):
    db = sqlite3.connect(path, timeout=10)
    try:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        db.execute("PRAGMA secure_delete=ON")
        if not initialize:
            db.execute("BEGIN" if readonly else "BEGIN IMMEDIATE")
        with db:
            yield db
    finally:
        db.close()


def throttle(path, scope, key, limit, seconds):
    # Commit attempts independently so rejected requests still consume quota.
    with session(path) as db:
        now = instant()
        bucket = digest(f"{scope}:{key}")
        db.execute("DELETE FROM limits WHERE expires<=?", (now,))
        count = db.execute(
            """INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket)
               DO UPDATE SET count=count+1 RETURNING count""",
            (bucket, now + seconds),
        ).fetchone()[0]
    check(count <= limit, "Too many attempts. Please wait and try again.", 429)


def new_family(db, name, email, password=None, demo=False, invite_only=False):
    user, family = uid(), uid()
    db.execute(
        """INSERT INTO users(id,email,name,password,demo,verified,created)
                  VALUES(?,?,?,?,?,?,?)""",
        (user, email, name, password, demo, demo, instant()),
    )
    db.execute("INSERT INTO families VALUES(?,?,?)", (family, f"{name}’s family", user))
    db.execute(
        "INSERT INTO members(family,user,role) VALUES(?,?,'owner')", (family, user)
    )
    db.execute(
        "INSERT INTO subscriptions(family,plan,cycle,changed) VALUES(?,?,'monthly',?)",
        (family, "Family" if demo else "Free", instant()),
    )
    db.execute("UPDATE users SET active_family=? WHERE id=?", (family, user))
    if invite_only:
        db.execute("UPDATE users SET invite_only=1 WHERE id=?", (user,))
    if not demo:
        db.execute(
            """INSERT INTO consent_events(user,purpose,version,granted,created)
                      VALUES(?,?,'local-1',1,?)""",
            (
                user,
                "invited adult" if invite_only else "guardian declaration",
                instant(),
            ),
        )
    return user


def resolve(db, cookie):
    user = db.execute(
        """SELECT u.* FROM users u JOIN sessions s ON s.user=u.id
        WHERE s.digest=? AND s.expires>? AND u.enabled AND u.verified""",
        (digest(cookie), instant()),
    ).fetchone()
    check(user, "Sign in to continue.", 401)
    member = db.execute(
        """SELECT f.id,f.name,m.role,m.scope,m.siblings,m.categories FROM families f JOIN members m ON f.id=m.family
        WHERE m.user=? AND (f.id=? OR f.owner=?) AND (m.expires IS NULL OR m.expires>=?)
        ORDER BY (f.id=?) DESC LIMIT 1""",
        (
            user["id"],
            user["active_family"],
            user["id"],
            stamp()[:10],
            user["active_family"],
        ),
    ).fetchone()
    check(member)
    return user, member


def account(db, cookie):
    user, member = resolve(db, cookie)
    return user["id"], member["id"], member["role"]


def child_access(db, family, child, user):
    check(
        db.execute(
            """SELECT 1 FROM children c JOIN members m ON m.family=c.family
               WHERE c.id=? AND c.family=? AND m.user=? AND (m.scope IS NULL OR m.scope=c.id OR c.id IN (SELECT value FROM json_each(m.siblings)))
               AND (m.expires IS NULL OR m.expires>=?)""",
            (child, family, user, stamp()[:10]),
        ).fetchone(),
        "Child profile unavailable.",
        404,
    )


def member_categories(db, family, user):
    row = db.execute(
        "SELECT categories FROM members WHERE family=? AND user=?", (family, user)
    ).fetchone()
    return (
        json.loads(row["categories"]) if row and row["categories"] is not None else None
    )


def record_access(kind, role, mine, write=False, categories=None):
    if kind in PRIVATE:
        return mine
    if role in {"owner", "parent"}:
        return True
    if kind in PARENT_ONLY:
        return False
    if categories is not None and CATEGORY_FOR_KIND.get(kind) not in categories:
        return False
    return not write or (
        role == "caregiver"
        and (mine or kind in {"task", "checklist", "reminder", "grocery"})
    )


def subscription_snapshot(row):
    sub = {key: row[key] for key in ("plan", "cycle", "coupon", "trialEnds")}
    expired = bool(sub["trialEnds"] and sub["trialEnds"] <= stamp()[:10])
    if expired:
        sub.update(plan="Free", cycle="monthly", coupon="", trialEnds=None)
    # A trial can expire without a database write.
    sub["revision"] = digest(f"plan:{row['family']}:{row['edit_version']}:{expired}")
    return sub


def message_revision(row):
    return digest(f"message:{row['id']}:{row['edit_version']}")


def set_plan(db, family, plan, cycle, expected, coupon="", trial=False):
    current = subscription_snapshot(
        db.execute("SELECT * FROM subscriptions WHERE family=?", (family,)).fetchone()
    )
    check(
        expected == current["revision"],
        "The plan changed. Review the current plan before trying again.",
        409,
    )
    check(coupon in {"", "GROW20"}, "Unknown demo code.", 422)
    check(plan != "Free" or not (coupon or trial), "Select a paid plan first.", 422)
    until = None
    if trial:
        check(
            not db.execute(
                "SELECT 1 FROM plan_changes WHERE family=? AND trialEnds IS NOT NULL",
                (family,),
            ).fetchone(),
            "This family has already tried a plan.",
            409,
        )
        until = (datetime.now(IST).date() + timedelta(days=14)).isoformat()
    db.execute(
        "UPDATE subscriptions SET edit_version=edit_version+1,plan=?,cycle=?,coupon=?,trialEnds=?,changed=? WHERE family=?",
        (plan, cycle, coupon, until, instant(), family),
    )
    db.execute(
        "INSERT INTO plan_changes(family,plan,cycle,coupon,trialEnds,at) VALUES(?,?,?,?,?,?)",
        (family, plan, cycle, coupon, until, stamp()),
    )


def revision(row):
    fields = [row[k] for k in ("id", "at", "title", "data")]
    if "sharing_version" in row.keys() and row["sharing_version"] is not None:
        fields.append(row["sharing_version"])
    if row["edit_version"]:
        fields.append({"edit": row["edit_version"]})
    return digest(json.dumps(fields))


def child_revision(child, version):
    fields = [child["id"], child["name"], child["dob"], child["profile"]]
    if version:
        fields.append(version)
    return digest(json.dumps(fields, sort_keys=True))


def scoped_ids(row):
    return (
        None if row["scope"] is None else [row["scope"], *json.loads(row["siblings"])]
    )


def settings_revision(user):
    return digest(f"{user['id']}:{user['settings_version']}")


def grant_revision(row):
    person = row["id"] if "id" in row.keys() else row["user"]
    return digest(
        json.dumps(
            [
                person,
                *[
                    row[k]
                    for k in (
                        "role",
                        "scope",
                        "siblings",
                        "expires",
                        "categories",
                        "grant_id",
                    )
                ],
            ]
        )
    )


def note_grants(db, family, child):
    """Bind explicit readers to the current grant, never a future re-invitation."""
    return {
        row["user"]: grant_revision(row)
        for row in db.execute(
            """SELECT * FROM members WHERE family=? AND role IN ('viewer','caregiver')
            AND (expires IS NULL OR expires>=?)""",
            (family, stamp()[:10]),
        )
        if (row["scope"] is None or child in scoped_ids(row))
        and (row["categories"] is None or "daily" in json.loads(row["categories"]))
    }


def note_visible(row, role, grant):
    return (
        row["readers"] is None
        or role in {"owner", "parent"}
        or grant in json.loads(row["readers"])
    )


def state(db, cookie):
    user, family = resolve(db, cookie)
    u, f, role = user["id"], family["id"], family["role"]
    categories = (
        json.loads(family["categories"]) if family["categories"] is not None else None
    )
    members = db.execute(
        """SELECT u.id,u.name,m.role,m.expires,m.scope,m.siblings,m.categories,m.grant_id FROM members m JOIN users u ON m.user=u.id
        WHERE m.family=? AND (m.expires IS NULL OR m.expires>=?)
        """,
        (f, stamp()[:10]),
    )
    children = []
    for row in db.execute(
        """SELECT * FROM children WHERE family=? AND
        (? IS NULL OR id=? OR id IN (SELECT value FROM json_each(?))) ORDER BY rowid""",
        (f, family["scope"], family["scope"], family["siblings"]),
    ):
        profile = json.loads(row["profile"])
        if role not in {"owner", "parent"}:
            contact = (
                profile.get("emergency")
                if role == "caregiver" and profile.get("shareEmergency") is True
                else None
            )
            profile = {
                key: value
                for key, value in profile.items()
                if key
                in {"diet", "restrictions", "sleep", "interests", "foods", "languages"}
            }
            if categories is not None:
                for field, category in {
                    "sleep": "sleep",
                    "foods": "feeding",
                    "interests": "activities",
                }.items():
                    if category not in categories:
                        profile.pop(field, None)
            if contact:
                profile["emergency"] = contact
        profile["allergies"] = [
            r[0]
            for r in db.execute(
                "SELECT name FROM allergies WHERE child=? ORDER BY name", (row["id"],)
            )
        ]
        child = {
            "id": row["id"],
            "name": row["name"],
            "dob": row["dob"],
            "profile": profile,
        }
        if role in {"owner", "parent"}:
            child["revision"] = child_revision(child, row["edit_version"])
        relation = db.execute(
            "SELECT label,revision FROM relationships WHERE user=? AND child=?",
            (u, row["id"]),
        ).fetchone()
        child["relationship"] = relation["label"] if relation else ""
        child["relationshipRevision"] = relation["revision"] if relation else "new"
        children.append(child)

    visible_ids = {c["id"] for c in children}
    records = []
    grants = {}
    for r in db.execute(
        """SELECT r.*,u.name author,s.readers,s.version sharing_version FROM records r JOIN children c ON c.id=r.child
            LEFT JOIN note_sharing s ON s.record=r.id
            LEFT JOIN users u ON u.id=r.user WHERE c.family=? ORDER BY r.at DESC,r.rowid DESC""",
        (f,),
    ):
        if r["child"] in visible_ids and record_access(
            r["kind"], role, r["user"] == u, categories=categories
        ):
            audience = {}
            if r["readers"] is not None:
                child_id = r["child"]
                if child_id not in grants:
                    grants[child_id] = note_grants(db, f, child_id)
                eligible = grants[child_id]
                if not note_visible(r, role, eligible.get(u)):
                    continue
                if role == "owner":
                    audience["noteReaders"] = sorted(
                        set(json.loads(r["readers"])) & set(eligible.values())
                    )
            records.append(
                {
                    "id": r["id"],
                    **audience,
                    "revision": revision(r),
                    "childId": r["child"],
                    "kind": r["kind"],
                    "at": r["at"],
                    "title": r["title"],
                    "data": json.loads(r["data"]),
                    "author": r["author"] or "Former caregiver",
                    "mine": r["user"] == u,
                }
            )
    messages = []
    for m in db.execute(
        """SELECT m.* FROM messages m JOIN children c ON c.id=m.child
            WHERE c.family=? AND m.user=? ORDER BY m.rowid DESC""",
        (f, u),
    ):
        if m["child"] not in visible_ids:
            continue
        messages.append(
            {
                "id": m["id"],
                "childId": m["child"],
                "question": m["question"],
                "answer": json.loads(m["answer"]),
                "at": m["at"],
                "mode": m["mode"],
                "style": m["style"],
                "language": m["language"],
                "revision": message_revision(m),
                "saved": bool(m["saved"]),
                "feedback": m["feedback"],
            }
        )
    sub = subscription_snapshot(
        db.execute("SELECT * FROM subscriptions WHERE family=?", (f,)).fetchone()
    )
    if role != "owner":
        sub.pop("revision")
    sub["history"] = (
        [
            dict(x)
            for x in db.execute(
                "SELECT plan,cycle,coupon,trialEnds,at FROM plan_changes WHERE family=? ORDER BY id DESC",
                (f,),
            )
        ]
        if role == "owner"
        else []
    )
    roster = []
    for row in members:
        ids = scoped_ids(row)
        if ids is not None and family["scope"] is not None:
            ids = [key for key in ids if key in visible_ids]
            if not ids:
                continue
        person = dict(row)
        person.pop("grant_id")
        person.pop("siblings")
        person["childIds"] = ids
        person["scope"] = ids[0] if ids else None
        raw = person.pop("categories")
        if role == "owner" or person["id"] == u:
            person["categories"] = json.loads(raw) if raw is not None else None
            person["revision"] = grant_revision(row)
        roster.append(person)
    shared = dict(
        family, categories=categories, members=roster, childIds=scoped_ids(family)
    )
    shared.pop("siblings")
    if role == "owner":
        shared["invitations"] = [
            {
                "id": i["public_id"],
                "role": i["role"],
                "expires": i["expires"],
                "validUntil": i["valid_until"],
                "childIds": scoped_ids(i),
                "categories": json.loads(i["categories"]) if i["categories"] else None,
            }
            for i in db.execute(
                """SELECT * FROM invitations WHERE family=? AND valid_until>?
                AND (expires IS NULL OR expires>=?) ORDER BY rowid DESC""",
                (f, instant(), stamp()[:10]),
            )
        ]
    preferences = json.loads(user["preferences"])
    return {
        "user": {
            "id": u,
            "name": user["name"],
            "email": user["email"],
            "demo": bool(user["demo"]),
            "inviteOnly": bool(user["invite_only"]),
            "revision": settings_revision(user),
            "preferences": preferences,
        },
        "playProvider": provider_name()
        if provider_name() in ("gemini", "openai")
        else "local",
        "family": shared,
        "children": children,
        "timers": [
            dict(r)
            for r in db.execute(
                """SELECT t.id,t.child childId,t.label,t.started,
                    COALESCE(u.name,'Former caregiver') author FROM active_sleep t
                    JOIN children c ON c.id=t.child LEFT JOIN users u ON u.id=t.author
                    WHERE c.family=?""",
                (f,),
            )
            if r["childId"] in visible_ids
            and record_access("sleep", role, False, categories=categories)
        ],
        "subscription": sub,
        "recipes": catalogue(db, budget=preferences.get("budget")),
        "records": records,
        "messages": messages,
    }


def seed(db, user):
    family = db.execute(
        "SELECT active_family FROM users WHERE id=?", (user,)
    ).fetchone()[0]
    db.execute(
        "UPDATE users SET preferences=? WHERE id=?",
        (
            json.dumps(
                {
                    "language": "English",
                    "country": "India",
                    "region": "Mumbai",
                    "diet": "Vegetarian",
                }
            ),
            user,
        ),
    )
    child = uid()
    today = datetime.now(IST).date()
    y, m = divmod(today.year * 12 + today.month - 1 - 8, 12)
    birth = today.replace(year=y, month=m + 1, day=min(28, today.day))
    db.execute(
        "INSERT INTO children(id,family,name,dob,profile) VALUES(?,?,?,?,?)",
        (
            child,
            family,
            "Mira",
            birth.isoformat(),
            json.dumps({"diet": "Vegetarian", "interests": "Music and peekaboo"}),
        ),
    )

    def add(kind, day, hour, title, **data):
        when = f"{today + timedelta(days=day)}T{hour}"
        db.execute(
            "INSERT INTO records(id,child,user,kind,at,title,data) VALUES(?,?,?,?,?,?,?)",
            (uid(), child, user, kind, when, title, json.dumps(data)),
        )

    for index, (hour, title, icon, subtitle) in enumerate(
        [
            ("08:00", "Breakfast", "feed", "Ripe banana mash"),
            ("10:00", "Morning nap", "sleep", "A quiet wind-down"),
            ("12:30", "Lunch", "feed", "Moong dal khichdi"),
            ("15:00", "Playtime", "activity", "Peekaboo together"),
            ("19:30", "Bedtime", "sleep", "A lullaby and cuddles"),
        ]
    ):
        add(
            "task",
            0,
            hour,
            title,
            icon=icon,
            mealSlot=title if icon == "feed" else "",
            subtitle="" if icon == "feed" else subtitle,
            done=index < 2,
        )
    for day in range(-7, 1):
        add("sleep", day, "00:00", "Night sleep", minutes=360 + day % 3 * 15)
        add("feed", day, "06:45", "Milk feed", ml=120)
        add("diaper", day, "07:10", "Wet diaper")
        add("feed", day, "08:00", "Ripe banana mash")
        add("diaper", day, "09:40", "Dirty diaper")
        add("sleep", day, "10:00", "Morning nap", minutes=75 + day % 4 * 5)
        add("feed", day, "11:30", "Milk feed", ml=90)
        if day:
            add("feed", day, "12:30", "Lunch")
            add("sleep", day, "14:00", "Afternoon nap", minutes=60 + day % 2 * 15)
            add("activity", day, "15:30", "Peekaboo")
            add("diaper", day, "16:00", "Wet diaper")
            add("feed", day, "16:30", "Milk feed", ml=100)
            add("sleep", day, "20:00", "Night sleep", minutes=240)
    add("appointment", 3, "11:00", "Paediatrician visit")
    add("reminder", 0, "17:30", "Restock diapers", done=False)
    add("growth", -30, "12:00", "Growth check", cm=68, kg=7.6)
    add("growth", -3, "12:00", "Growth check", cm=69, kg=7.9)
