"""Account lifecycle. The local mailbox is strictly a development adapter."""

import hmac
import os
import re
import secrets
import smtplib
import ssl
from email.message import EmailMessage
from hashlib import scrypt
from typing import Annotated

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from .storage import (
    account,
    audit,
    check,
    digest,
    instant,
    new_family,
    seed,
    session,
    state,
    throttle,
    uid,
)

router = APIRouter(prefix="/api")
COOKIE = "nurtora_session"
DEVICE = "nurtora_local_mailbox"
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)
]
Passphrase = Annotated[str, StringConstraints(min_length=8, max_length=256)]
Code = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=6, max_length=100)
]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Email(Input):
    email: str = Field(max_length=254)

    @field_validator("email")
    @classmethod
    def email_address(cls, value):
        value = value.strip().lower()
        if not re.fullmatch(
            r"[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+", value
        ):
            raise ValueError("Use a valid email address.")
        return value


class Login(Email):
    password: Passphrase


class Register(Login):
    inviteOnly: bool = False
    name: Name
    consent: bool


class Verify(Email):
    code: Code


class Reset(Verify):
    password: Passphrase


def hash_password(password, salt=None):
    salt = salt or uid()
    key = scrypt(
        password.encode(),
        salt=bytes.fromhex(salt),
        n=2**15,
        r=8,
        p=3,
        dklen=64,
        maxmem=64 * 1024**2,
    )
    return salt + ":" + key.hex()


PREVIEW_COOKIE = "__Host-nurtora"


def cookie(request):
    return request.cookies.get(
        PREVIEW_COOKIE if request.app.state.hosted else COOKIE, ""
    )


def set_cookie(response, name, value, ttl):
    response.set_cookie(
        name,
        value,
        httponly=True,
        samesite="strict",
        max_age=ttl,
        secure=os.getenv("NURTORA_SECURE_COOKIE") == "1",
        path="/api",
    )


def limit(req, scope, email="", attempts=8):
    path = req.app.state.db
    throttle(path, scope, req.client.host if req.client else "local", 50, 600)
    if email:
        throttle(path, scope + "-address", email, attempts, 600)


def login_user(db, req, response, user):
    now = instant()
    token = secrets.token_urlsafe(32)
    ttl = 4 * 3600 if req.app.state.hosted else 7 * 86400
    db.execute(
        "DELETE FROM sessions WHERE expires<=? OR digest=?", (now, digest(cookie(req)))
    )
    db.execute("DELETE FROM challenges WHERE expires<=?", (now,))
    db.execute("DELETE FROM signup_devices WHERE expires<=?", (now,))
    db.execute("DELETE FROM invitations WHERE valid_until<=?", (now,))
    db.execute("INSERT INTO sessions VALUES(?,?,?)", (digest(token), user, now + ttl))
    audit(db, user, "session.started")
    if req.app.state.hosted:
        response.set_cookie(
            PREVIEW_COOKIE,
            token,
            httponly=True,
            secure=True,
            samesite="strict",
            path="/",
            max_age=ttl,
        )
    else:
        set_cookie(response, COOKIE, token, ttl)
    return state(db, token)


def challenge(db, user, purpose, email, preview):
    code = f"{secrets.randbelow(1000000):06d}"
    db.execute(
        "INSERT OR REPLACE INTO challenges VALUES(?,?,?,?)",
        (user, purpose, digest(code), instant() + 600),
    )
    if os.getenv("NURTORA_MAIL", "local") == "local":
        if preview:
            return {"code": code, "delivery": "local"}
        print("Nurtora dev inbox • reset code:", code, flush=True)
        return {"delivery": "local"}
    if os.getenv("NURTORA_MAIL") != "smtp":
        raise HTTPException(503, "Email delivery unavailable.")
    try:
        message = EmailMessage()
        message["From"] = os.environ["SMTP_FROM"]
        message["To"] = email
        message["Subject"] = "Nurtora account " + purpose
        message.set_content(
            f"Your {purpose} code is {code}. It expires in 10 minutes. Do not share it."
        )
        with smtplib.SMTP_SSL(
            os.environ["SMTP_HOST"],
            int(os.getenv("SMTP_PORT", "465")),
            timeout=8,
            context=ssl.create_default_context(),
        ) as smtp:
            smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
            smtp.send_message(message)
    except (OSError, KeyError, ValueError, smtplib.SMTPException):
        raise HTTPException(503, "Check the email delivery configuration.") from None
    return {"delivery": "smtp"}


@router.post("/demo")
def demo(req: Request, response: Response):
    limit(req, "demo")
    with session(req.app.state.db) as db:
        check(
            db.execute("SELECT enabled FROM flags WHERE key='demo_access'").fetchone()[
                0
            ],
            "Demo disabled.",
        )
        user = new_family(db, "Ananya", f"demo-{uid()[:12]}@example.invalid", demo=True)
        seed(db, user)
        return login_user(db, req, response, user)


@router.post("/register")
def register(payload: Register, req: Request, response: Response):
    check(payload.consent, "Adult consent is required.", 422)
    limit(req, "register", payload.email, 4)
    password = hash_password(payload.password)
    with session(req.app.state.db) as db:
        existing = db.execute(
            "SELECT id,verified FROM users WHERE email=?", (payload.email,)
        ).fetchone()
        if existing:
            check(not existing["verified"], "Email already in use.", 409)
            db.execute("DELETE FROM users WHERE id=?", (existing["id"],))
        user = new_family(
            db, payload.name, payload.email, password, invite_only=payload.inviteOnly
        )
        if os.getenv("NURTORA_MAIL", "local") == "local":
            device = secrets.token_urlsafe(32)
            db.execute(
                "INSERT INTO signup_devices VALUES(?,?,?)",
                (user, digest(device), instant() + 86400),
            )
            set_cookie(response, DEVICE, device, 86400)
        return challenge(db, user, "verify", payload.email, True)


def redeem(db, payload, purpose):
    match = db.execute(
        """SELECT u.id,c.digest FROM users u JOIN challenges c ON u.id=c.user
               WHERE u.email=? AND u.enabled AND c.purpose=? AND c.expires>?""",
        (payload.email, purpose, instant()),
    ).fetchone()
    check(
        match and hmac.compare_digest(match["digest"], digest(payload.code)),
        "Invalid or expired code.",
        400,
    )
    db.execute("DELETE FROM challenges WHERE user=?", (match["id"],))
    return match["id"]


@router.post("/verify")
def verify(payload: Verify, req: Request, response: Response):
    limit(req, "verify", payload.email)
    with session(req.app.state.db) as db:
        user = redeem(db, payload, "verify")
        db.execute("UPDATE users SET verified=1 WHERE id=?", (user,))
        return login_user(db, req, response, user)


@router.post("/forgot")
def forgot(payload: Email, req: Request):
    limit(req, "forgot", payload.email, 4)
    with session(req.app.state.db) as db:
        row = db.execute(
            """SELECT u.id,d.digest,d.expires FROM users u LEFT JOIN signup_devices d ON u.id=d.user
             WHERE u.email=? AND u.enabled AND u.verified AND NOT u.demo AND u.password IS NOT NULL""",
            (payload.email,),
        ).fetchone()
        if not row:
            return {"delivery": os.getenv("NURTORA_MAIL", "local")}
        preview = (
            row["expires"]
            and row["expires"] > instant()
            and hmac.compare_digest(row["digest"], digest(req.cookies.get(DEVICE, "")))
        )
        return challenge(db, row["id"], "reset", payload.email, preview)


@router.post("/reset")
def reset(payload: Reset, req: Request, response: Response):
    limit(req, "reset", payload.email)
    with session(req.app.state.db) as db:
        user = redeem(db, payload, "reset")
        db.execute(
            "UPDATE users SET password=? WHERE id=?",
            (hash_password(payload.password), user),
        )
        db.execute("DELETE FROM sessions WHERE user=?", (user,))
        db.execute("DELETE FROM signup_devices WHERE user=?", (user,))
        audit(db, user, "password.reset")
        return login_user(db, req, response, user)


@router.post("/login")
def login(payload: Login, req: Request, response: Response):
    limit(req, "login", payload.email)
    with session(req.app.state.db, readonly=True) as db:
        row = db.execute(
            """SELECT id,password FROM users WHERE email=? AND enabled AND verified AND NOT demo AND password IS NOT NULL""",
            (payload.email,),
        ).fetchone()
    expected = row["password"] if row else uid() + ":" + "0" * 128
    ok = hmac.compare_digest(
        expected, hash_password(payload.password, expected.split(":")[0])
    )
    check(ok and row, "Check your email and password.", 401)
    with session(req.app.state.db) as db:
        check(
            db.execute(
                "SELECT id FROM users WHERE enabled AND id=? AND password=?",
                (row["id"], expected),
            ).fetchone(),
            "Sign in again.",
            401,
        )
        return login_user(db, req, response, row["id"])


@router.post("/logout")
def logout(req: Request, response: Response):
    with session(req.app.state.db) as db:
        db.execute("DELETE FROM sessions WHERE digest=?", (digest(cookie(req)),))
    if req.app.state.hosted:
        response.delete_cookie(
            PREVIEW_COOKIE, path="/", secure=True, httponly=True, samesite="strict"
        )
        return {"ok": True}
    response.delete_cookie(COOKIE, path="/api")
    return {"ok": True}


@router.delete("/account")
def delete_account(req: Request, response: Response):
    with session(req.app.state.db) as db:
        user, _, _ = account(db, cookie(req))
        audit(db, user, "account.deleted")
        db.execute(
            "DELETE FROM records WHERE user=? AND kind IN ('memory','wellbeing')",
            (user,),
        )
        db.execute("DELETE FROM users WHERE id=?", (user,))
    if req.app.state.hosted:
        response.delete_cookie(
            PREVIEW_COOKIE, path="/", secure=True, httponly=True, samesite="strict"
        )
        return {"ok": True}
    response.delete_cookie(COOKIE, path="/api")
    response.delete_cookie(DEVICE, path="/api")
    return {"ok": True}
