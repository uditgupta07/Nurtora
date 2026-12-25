"""Local operations console. Deliberately excludes child profiles and private chat text."""

import hmac
import os
import secrets
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

from fastapi import APIRouter, Request
from fastapi.responses import FileResponse
from pydantic import Field

from . import bookings
from .auth import Input
from .catalogue import LIBRARY, allow_samples, catalogue, snapshot, version
from .nora_content import SOURCES
from .storage import (
    audit,
    check,
    instant,
    session,
    set_plan,
    subscription_snapshot,
    throttle,
    uid,
)

router = APIRouter(prefix="/api/admin")
ASSETS = Path(__file__).with_name("console")
POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"


def configure(api, token):
    token = token or os.getenv("NURTORA_ADMIN_TOKEN")
    if not token:
        file = api.state.db.parent / "admin-token"
        if not file.exists():
            with file.open("x", encoding="ascii") as stream:
                stream.write(secrets.token_urlsafe(36))
            file.chmod(0o600)
        token = file.read_text(encoding="ascii").strip()
    if len(token) < 24 or not token.isascii():
        raise ValueError(
            "Configure a random NURTORA_ADMIN_TOKEN of at least 24 ASCII characters."
        )
    api.state.admin_token = token
    api.include_router(router)


class Draft(Input):
    title: str = Field(min_length=3, max_length=140)
    category: Literal[
        "Recipe", "Activity", "Parenting", "AI knowledge", "Health", "Source"
    ]
    audience: str = Field(min_length=2, max_length=100)
    url: str = Field(max_length=1000)
    draft: str = Field(min_length=10, max_length=4000)


class Submission(Input):
    version: str = Field(min_length=64, max_length=64)


class Release(Input):
    status: Literal["published", "withdrawn"]
    note: str = Field(min_length=5, max_length=500)


class Review(Input):
    status: Literal["needs revision", "rejected", "approved"]
    note: str = Field(min_length=5, max_length=500)


class Flag(Input):
    enabled: bool


class Plan(Input):
    revision: str | None = None
    plan: Literal["Free", "Premium", "Family"]


class Incident(Input):
    status: Literal["open", "triaged", "closed"]


def authorize(req):
    value = req.headers.get("authorization", "")
    expected = "Bearer " + req.app.state.admin_token
    if not hmac.compare_digest(value.encode(), expected.encode()):
        throttle(
            req.app.state.db,
            "admin",
            req.client.host if req.client else "local",
            8,
            300,
        )
        check(False, "Enter the local operator token.", 401)


def console(db):
    def rows(query):
        return [dict(row) for row in db.execute(query)]

    summary = dict(
        db.execute("""SELECT (SELECT COUNT(*) FROM users WHERE verified AND NOT demo) users,
        (SELECT COUNT(*) FROM users WHERE demo) demos,(SELECT COUNT(*) FROM messages) answers,
        (SELECT COUNT(*) FROM reviews WHERE status='pending') pending""").fetchone()
    )
    accounts = rows("""SELECT u.id,u.name,u.demo,u.enabled,u.created,
                   s.family,s.plan,s.cycle,s.coupon,s.trialEnds,s.edit_version
                   FROM users u JOIN families f ON f.owner=u.id JOIN subscriptions s ON s.family=f.id
                   WHERE u.verified ORDER BY u.rowid DESC LIMIT 150""")
    for account in accounts:
        plan = subscription_snapshot(account)
        for key in ("family", "coupon", "trialEnds", "edit_version"):
            account.pop(key)
        account.update(
            plan=plan["plan"], cycle=plan["cycle"], planRevision=plan["revision"]
        )
    events = rows("SELECT action,actor,created FROM audit ORDER BY id DESC LIMIT 60")
    issues = rows("""SELECT m.id,m.at,json_extract(m.answer,'$.risk') risk,
       json_extract(m.answer,'$.provider') provider,
       CASE WHEN m.feedback<>'' THEN 1 ELSE 0 END hasFeedback,
       COALESCE(i.status,'open') status FROM messages m LEFT JOIN incident_actions i ON i.message=m.id
       WHERE m.feedback<>'' OR json_extract(m.answer,'$.risk') IN ('urgent','restricted')
       ORDER BY m.rowid DESC LIMIT 100""")
    return {
        "summary": summary,
        "noraUsage": dict(
            db.execute("""
            SELECT coalesce(sum(json_extract(answer,'$.usage.requests')),0) requests,
              coalesce(sum(json_extract(answer,'$.usage.retries')),0) retries,
              coalesce(sum(json_extract(answer,'$.usage.rate_limited')),0) limited,
              coalesce(sum(json_extract(answer,'$.usage.total_tokens')),0) tokens
            FROM messages WHERE json_type(answer,'$.usage.requests')='integer'
        """).fetchone()
        ),
        "accounts": accounts,
        "issues": issues,
        "flags": rows("SELECT * FROM flags ORDER BY key"),
        "bookings": bookings.operator_view(db),
        "recipes": catalogue(db, admin=True),
        "samplesAllowed": allow_samples(),
        "reviews": rows(
            """SELECT r.*, e.recipe, e.version FROM reviews r LEFT JOIN recipe_editions e ON e.item=r.id WHERE r.status='pending' OR r.id IN (SELECT id FROM reviews ORDER BY updated DESC,rowid DESC LIMIT 100) ORDER BY r.updated DESC,r.rowid DESC"""
        ),
        "history": rows("""SELECT h.status,h.reviewer,h.note,h.created,r.title,e.version FROM review_history h
                              JOIN reviews r ON h.item=r.id LEFT JOIN recipe_editions e ON e.item=r.id ORDER BY h.id DESC LIMIT 50"""),
        "sources": list(SOURCES.values()),
        "events": events,
        "reviewerConfigured": bool(
            os.getenv("NURTORA_REVIEWER_NAME", "").strip()
            and len(os.getenv("NURTORA_REVIEWER_TOKEN", "")) >= 24
        ),
    }


@router.get("", include_in_schema=False)
def page():
    return FileResponse(
        ASSETS / "index.html", headers={"Content-Security-Policy": POLICY}
    )


@router.get("/console.js", include_in_schema=False)
def javascript():
    return FileResponse(ASSETS / "console.js", media_type="application/javascript")


@router.get("/console.css", include_in_schema=False)
def stylesheet():
    return FileResponse(ASSETS / "console.css", media_type="text/css")


@router.get("/overview")
def overview(req: Request):
    authorize(req)
    with session(req.app.state.db, readonly=True) as db:
        return console(db)


@router.patch("/accounts/{id}")
def access(id: str, payload: Flag, req: Request):
    authorize(req)
    with session(req.app.state.db) as db:
        check(
            db.execute(
                "UPDATE users SET enabled=? WHERE id=?", (payload.enabled, id)
            ).rowcount,
            "Unknown user.",
            404,
        )
        if not payload.enabled:
            db.execute("DELETE FROM sessions WHERE user=?", (id,))
            db.execute("DELETE FROM challenges WHERE user=?", (id,))
        audit(
            db,
            None,
            "admin." + ("restored." if payload.enabled else "suspended.") + id[:8],
        )
        return console(db)


@router.patch("/accounts/{id}/plan")
def change_plan(id: str, payload: Plan, req: Request):
    authorize(req)
    with session(req.app.state.db) as db:
        family = db.execute("SELECT id FROM families WHERE owner=?", (id,)).fetchone()
        check(family, "Unknown user.", 404)
        set_plan(db, family["id"], payload.plan, "monthly", payload.revision)
        audit(db, None, "admin.plan." + id[:8])
        return console(db)


@router.patch("/flags/{key}")
def switch(key: str, payload: Flag, req: Request):
    authorize(req)
    if key == "sample_recipes" and payload.enabled:
        check(allow_samples(), "This server only allows published recipes.")
    with session(req.app.state.db) as db:
        check(
            db.execute(
                "UPDATE flags SET enabled=? WHERE key=?", (payload.enabled, key)
            ).rowcount,
            "Unknown feature.",
            404,
        )
        audit(db, None, "admin." + key + "." + str(payload.enabled))
        return console(db)


@router.post("/drafts")
def draft(payload: Draft, req: Request):
    authorize(req)
    try:
        parsed = urlparse(payload.url)
        check(
            parsed.scheme == "https"
            and parsed.hostname
            and not parsed.username
            and not parsed.password,
            "Use a public HTTPS source.",
            422,
        )
    except ValueError:
        check(False, "Invalid URL.", 422)
    with session(req.app.state.db) as db:
        item = uid()
        db.execute(
            """INSERT INTO reviews(id,title,url,category,audience,draft,status,updated)
                   VALUES(?,?,?,?,?,?,'pending',?)""",
            (
                item,
                payload.title,
                payload.url,
                payload.category,
                payload.audience,
                payload.draft,
                instant(),
            ),
        )
        audit(db, None, "admin.draft." + item[:8])
        return console(db)


@router.patch("/drafts/{id}")
def review(id: str, payload: Review, req: Request):
    authorize(req)
    reviewer = "Editorial"
    if payload.status == "approved":
        secret = os.getenv("NURTORA_REVIEWER_TOKEN", "")
        reviewer = os.getenv("NURTORA_REVIEWER_NAME", "").strip()
        check(
            len(secret) >= 24
            and reviewer
            and req.app.state.admin_token != secret
            and hmac.compare_digest(
                req.headers.get("x-reviewer-token", "").encode(), secret.encode()
            ),
            "A separate credentialed reviewer must sign off.",
        )
    check(len(payload.note.strip()) >= 5, "Add a reason for this decision.", 422)
    with session(req.app.state.db) as db:
        if payload.status == "approved":
            edition = db.execute(
                "SELECT * FROM recipe_editions WHERE item=?", (id,)
            ).fetchone()
            if edition:
                assert_current(db, edition, "pending")
                db.execute(
                    "UPDATE recipe_editions SET reviewed=? WHERE item=?",
                    (instant(), id),
                )
        check(
            db.execute(
                """UPDATE reviews SET status=?,reviewer=?,note=?,updated=?
              WHERE id=? AND status='pending'""",
                (payload.status, reviewer, payload.note, instant(), id),
            ).rowcount,
            "Submit revisions as a new draft.",
            409,
        )
        db.execute(
            """INSERT INTO review_history(item,status,reviewer,note,created)
                      VALUES(?,?,?,?,?)""",
            (id, payload.status, reviewer, payload.note, instant()),
        )
        audit(db, None, "admin.review." + id[:8] + "." + payload.status)
        return console(db)


def assert_current(db, edition, status):
    current = next(
        (item for item in catalogue(db, admin=True) if item["id"] == edition["recipe"]),
        None,
    )
    check(
        current and current["item"] == edition["item"] and current["status"] == status,
        "The recipe or its status has changed. Refresh the catalogue.",
        409,
    )


@router.post("/recipes/{key}/submit")
def submit_recipe(key: str, payload: Submission, req: Request):
    authorize(req)
    recipe = LIBRARY.get(key)
    check(recipe, "Unknown recipe.", 404)
    with session(req.app.state.db) as db:
        entry = next(item for item in catalogue(db, admin=True) if item["id"] == key)
        check(
            payload.version == version(recipe)
            and entry["status"] in {"sample", "unsubmitted", "changed", "withdrawn"},
            "Refresh the catalogue. A new revision may be needed.",
            409,
        )
        item = uid()
        body = "\n\n".join(
            [
                str(recipe["minutes"]) + " min",
                f"{recipe['minMonths']} to {recipe['maxMonths']} completed months, "
                + ", ".join(recipe["slots"]),
                "Approximate household cost - " + recipe["costBand"],
                ", ".join(recipe["ingredients"]),
                "Allergen tags - " + (", ".join(recipe["allergens"]) or "None listed"),
                "Texture - " + recipe["texture"],
                "Choking precautions - " + recipe["choking"],
                recipe["method"],
                recipe["caution"],
                recipe["source"][0],
            ]
        )
        db.execute(
            """INSERT INTO reviews(id,title,url,category,audience,draft,status,updated)
            VALUES(?,?,?,'Recipe',?,?,'pending',?)""",
            (
                item,
                recipe["title"],
                recipe["source"][1],
                recipe["audience"],
                body,
                instant(),
            ),
        )
        db.execute(
            "INSERT INTO recipe_editions(item,recipe,version,snapshot) VALUES(?,?,?,?)",
            (item, key, payload.version, snapshot(recipe)),
        )
        audit(db, None, "admin.recipe.submitted." + item[:8])
        return console(db)


@router.patch("/recipes/{id}/release")
def release_recipe(id: str, payload: Release, req: Request):
    authorize(req)
    check(len(payload.note.strip()) >= 5, "Add a reason for this change.", 422)
    with session(req.app.state.db) as db:
        row = db.execute("SELECT * FROM recipe_editions WHERE item=?", (id,)).fetchone()
        check(row, "Choose a catalogue review.", 404)
        assert_current(
            db, row, "approved" if payload.status == "published" else "published"
        )
        check(row["reviewed"], "Professional sign-off is missing.", 409)
        db.execute(
            "UPDATE reviews SET status=?,updated=? WHERE id=?",
            (payload.status, instant(), id),
        )
        db.execute(
            """INSERT INTO review_history(item,status,reviewer,note,created)
                      VALUES(?,?,'Operator',?,?)""",
            (id, payload.status, payload.note.strip(), instant()),
        )
        audit(db, None, "admin.recipe." + payload.status + "." + id[:8])
        return console(db)


@router.patch("/issues/{id}")
def triage(id: str, payload: Incident, req: Request):
    authorize(req)
    with session(req.app.state.db) as db:
        check(
            db.execute("SELECT 1 FROM messages WHERE id=?", (id,)).fetchone(),
            "Message removed.",
            404,
        )
        db.execute(
            "INSERT OR REPLACE INTO incident_actions VALUES(?,?,?)",
            (id, payload.status, instant()),
        )
        audit(db, None, "admin.incident." + id[:8] + "." + payload.status)
        return console(db)


@router.patch("/bookings/{id}")
def expert_decision(id: str, payload: bookings.Decision, req: Request):
    authorize(req)
    with session(req.app.state.db) as db:
        row = db.execute(
            "SELECT * FROM records WHERE id=? AND kind='booking'", (id,)
        ).fetchone()
        bookings.decide(db, row, payload, operator=True)
        audit(db, None, "booking.demo." + payload.action)
        return console(db)
