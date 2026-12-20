"""Google Identity Services popup, opt-in. Never link an account on a matching email."""

import hmac
import os
import secrets

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import Field

from .auth import Email, Input, limit, login_user, set_cookie
from .storage import audit, check, digest, instant, new_family, session

router = APIRouter(prefix="/api/auth")
DEVICE = "nurtora_google_device"


class SignIn(Input):
    credential: str = Field(min_length=12, max_length=8192)
    nonce: str = Field(min_length=20, max_length=128)
    consent: bool


@router.get("/options")
def options():
    return {"google": bool(os.getenv("GOOGLE_CLIENT_ID"))}


@router.post("/google/start")
def start(req: Request, response: Response):
    client = os.getenv("GOOGLE_CLIENT_ID")
    check(client, "Google sign-in is not configured.", 503)
    limit(req, "google-start")
    device = secrets.token_urlsafe(32)
    nonce = secrets.token_urlsafe(32)
    with session(req.app.state.db) as db:
        db.execute("DELETE FROM signin_nonces WHERE expires<=?", (instant(),))
        db.execute(
            "INSERT INTO signin_nonces VALUES(?,?,?)",
            (digest(nonce), digest(device), instant() + 300),
        )
    set_cookie(response, DEVICE, device, 300)
    return {"clientId": client, "nonce": nonce}


def verified_token(value, client):
    try:
        from google.auth.transport.requests import Request as Transport
        from google.oauth2.id_token import verify_oauth2_token
        from google.auth.exceptions import GoogleAuthError
    except ImportError:
        raise HTTPException(503, "Google verification library missing.") from None
    try:
        request = Transport()

        def bounded(*args, **kwargs):
            kwargs["timeout"] = 8
            return request(*args, **kwargs)

        return verify_oauth2_token(value, bounded, client)
    except (GoogleAuthError, ValueError, KeyError, TypeError):
        raise HTTPException(
            401, "Could not verify Google sign-in. Try again."
        ) from None


@router.post("/google")
def finish(payload: SignIn, req: Request, response: Response):
    client = os.getenv("GOOGLE_CLIENT_ID")
    check(client, "Google sign-in is not configured.", 503)
    check(payload.consent, "Guardian declaration is required.", 422)
    limit(req, "google-signin")
    with session(req.app.state.db) as db:
        used = db.execute(
            "DELETE FROM signin_nonces WHERE digest=? AND device=? AND expires>?",
            (digest(payload.nonce), digest(req.cookies.get(DEVICE, "")), instant()),
        ).rowcount
    check(used, "Restart Google sign-in.", 401)
    claims = verified_token(payload.credential, client)
    subject = claims.get("sub")
    check(
        isinstance(subject, str)
        and 0 < len(subject) <= 255
        and claims.get("email_verified") is True
        and hmac.compare_digest(
            str(claims.get("nonce")).encode(), payload.nonce.encode()
        ),
        "Google verification failed.",
        401,
    )
    try:
        email = Email(email=claims.get("email")).email
    except ValueError:
        raise HTTPException(401, "A verified address is required.") from None
    with session(req.app.state.db) as db:
        existing = db.execute(
            """SELECT u.id,u.enabled FROM users u JOIN external_identities x ON u.id=x.user
                               WHERE x.provider='google' AND x.subject=?""",
            (subject,),
        ).fetchone()
        if existing:
            check(existing["enabled"])
            user = existing["id"]
        else:
            check(
                not db.execute(
                    "SELECT 1 FROM users WHERE email=?", (email,)
                ).fetchone(),
                "This address already has a Nurtora account. Sign in with the original method.",
                409,
            )
            user = new_family(
                db,
                (str(claims.get("given_name") or "Parent").strip() or "Parent")[:64],
                email,
            )
            db.execute("UPDATE users SET verified=1 WHERE id=?", (user,))
            db.execute(
                "INSERT INTO external_identities VALUES('google',?,?)", (subject, user)
            )
            audit(db, user, "identity.google")
        response.delete_cookie(DEVICE, path="/api")
        return login_user(db, req, response, user)
