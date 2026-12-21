"""Invite-only Render preview. No local files or external identity providers."""

import hmac
import os
import re
from tempfile import TemporaryDirectory
from urllib.parse import parse_qs

from fastapi import HTTPException, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from starlette.concurrency import run_in_threadpool

from . import auth
from .storage import digest, instant, session, throttle


def configure(api):
    host = os.getenv("RENDER_EXTERNAL_HOSTNAME", "")
    code = os.getenv("NURTORA_DEMO_CODE", "")
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*[.]onrender[.]com", host):
        raise RuntimeError("Missing or invalid Render hostname.")
    if not 32 <= len(code) <= 128 or not re.fullmatch(r"[A-Za-z0-9+/=_-]+", code):
        raise RuntimeError("Configure a generated 32-128 character base64 demo code.")
    api.state.preview = TemporaryDirectory(prefix="nurtora-preview-")
    api.state.code_digest = digest(code)
    return host


def gate(message="", status=200):
    return HTMLResponse(
        f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nurtora | Private demo</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#faf9f4;color:#173b32;font:1rem/1.55 system-ui;display:grid;min-height:100svh;place-items:center;padding:18px}}
main{{background:white;max-width:27rem;padding:clamp(20px,5vw,36px);border:1px solid #dfe8dc;border-radius:24px}}
b{{color:#296c58}}h1{{font:600 2rem Georgia;margin:.6em 0}}input,button{{font:inherit;width:100%;border:1px solid #73968b;padding:12px;border-radius:12px;margin:6px 0 14px}}
button{{background:#306e5b;color:white;font-weight:bold;cursor:pointer}}[role=alert]{{color:#932d25}}small{{display:block}}
</style>
<main><b>Nurtora &nbsp; / &nbsp; Private demo</b><h1>Explore a sample family</h1>
<p>Use fictional details only. Never enter real names, contact details or health information. This temporary demo can reset at any time.</p>
<p role="alert">{message}</p>
<form action="/access" method="post"><label for="code">Invitation access code</label>
<input id="code" name="code" type="password" autocomplete="off" required maxlength="128">
<button>Open the demo</button></form>
<small>For invited adults only. No medical advice, real payments or appointments. Close your session in Settings when finished.</small></main></html>""",
        status_code=status,
    )


def allowed(req):
    token = auth.cookie(req)
    if not token:
        return False
    path = req.app.state.db
    with session(path, readonly=True) as db:
        row = db.execute(
            """SELECT u.id FROM sessions s JOIN users u ON u.id=s.user
            WHERE s.digest=? AND s.expires>? AND u.demo AND u.enabled AND u.verified""",
            (digest(token), instant()),
        ).fetchone()
    if row and req.url.path.startswith("/api/"):
        throttle(path, "preview", row["id"], 180, 60)
    return bool(row)


def enter(req, code):
    # Cap total attempts even if callers forge forwarding headers.
    try:
        throttle(req.app.state.db, "preview-entry", "all", 30, 300)
        if not hmac.compare_digest(digest(code), req.app.state.code_digest):
            return gate("That code did not match. Check your invitation.", 403)
        response = RedirectResponse("/", status_code=303)
        auth.demo(req, response)
        return response
    except HTTPException as exc:
        if exc.status_code == 429:
            return gate("Too many attempts. Please try again in a few minutes.", 429)
        raise


async def boundary(req: Request, call_next):
    if req.url.path == "/api/health" and req.method == "GET":
        return await call_next(req)
    if req.headers.get("x-forwarded-proto", req.url.scheme) != "https":
        return HTMLResponse("HTTPS required.", 403)
    if req.url.path == "/access" and req.method == "POST":
        if (
            req.headers.get("content-type", "").split(";")[0]
            != "application/x-www-form-urlencoded"
        ):
            return gate("Use the invitation form.", 415)
        body = await req.body()
        code = parse_qs(body.decode("utf-8", "replace")).get("code", [""])[0]
        return await run_in_threadpool(enter, req, code)
    if not await run_in_threadpool(allowed, req):
        if req.method == "GET" and req.url.path in ("/", "/access"):
            return gate()
        raise HTTPException(401, "Your demo session ended. Open the invitation again.")
    return await call_next(req)
