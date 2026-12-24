"""Nurtora API and same-origin PWA host (loopback development and protected Render preview)."""

import os
import re
import sqlite3
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import admin, auth, conversations, documents, family, google_login, sleep
from .storage import ROOT, initialize, session
from . import hosted


def error(message, status):
    return JSONResponse(
        {"error": message}, status_code=status, headers={"Cache-Control": "no-store"}
    )


def create_app(path=None, admin_token=None):
    preview = any(
        key in os.environ
        for key in (
            "RENDER",
            "RENDER_EXTERNAL_HOSTNAME",
            "NURTORA_HOSTED_DEMO",
            "NURTORA_DEMO_CODE",
        )
    )
    api = FastAPI(
        title="Nurtora",
        version="0.1.0",
        docs_url=None if preview else "/api/docs",
        openapi_url=None if preview else "/api/openapi.json",
        redoc_url=None,
    )
    api.state.db = Path(
        path or os.getenv("NURTORA_DB") or ROOT / ".local" / "nurtora.sqlite"
    )
    api.state.hosted = preview
    if preview:
        host = hosted.configure(api)
        api.state.db = Path(api.state.preview.name) / "synthetic.sqlite"
    initialize(api.state.db)
    public = os.getenv("NURTORA_ORIGIN", "").rstrip("/")
    origins = {
        f"http://{host}:{port}"
        for host in ("localhost", "127.0.0.1")
        for port in (3000, 8000)
    }
    if public:
        origins.add(public)
    hosts = {origin.split("://")[-1] for origin in origins} | {
        "testserver",
        "localhost",
        "127.0.0.1",
    }

    if preview:
        origins = {"https://" + host}
        hosts = {host}

    @api.middleware("http")
    async def safe_request(request: Request, call_next):
        if request.headers.get("host", "").lower() not in hosts:
            return error("Unexpected host. Check NURTORA_ORIGIN.", 403)
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            if (preview or request.headers.get("origin")) and request.headers.get(
                "origin"
            ) not in origins:
                return error("Untrusted request origin.", 403)
            if request.headers.get("sec-fetch-site") == "cross-site":
                return error("Cross-site request rejected.", 403)
            upload = (
                not preview
                and request.method == "POST"
                and re.fullmatch(
                    r"/api/children/[a-f0-9]{32}/documents", request.url.path
                )
            )
            access = preview and request.url.path == "/access"
            maximum = 1024 if access else (6 * 1024 * 1024 if upload else 32768)
            length = request.headers.get("content-length", "0")
            if (
                "transfer-encoding" in request.headers
                or not length.isdecimal()
                or len(length) > 7
                or int(length) > maximum
            ):
                return error("Request too large.", 413)
            if (
                not access
                and int(length) > 0
                and request.headers.get("content-type", "").split(";")[0].strip()
                != "application/json"
            ):
                return error("Send JSON.", 415)
        if preview:
            try:
                response = await hosted.boundary(request, call_next)
            except HTTPException as exc:
                response = error(exc.detail, exc.status_code)
            except sqlite3.OperationalError:
                response = error("Demo unavailable. Try again shortly.", 503)
            response.headers["X-Nurtora-Demo"] = "1"
            response.headers["Cache-Control"] = "private, no-store"
            response.headers["Strict-Transport-Security"] = "max-age=86400"
            response.headers["Content-Security-Policy"] = (
                "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'"
            )
        else:
            response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        # A no-referrer form POST would send Origin: null and fail the invite check.
        response.headers["Referrer-Policy"] = (
            "same-origin" if preview else "no-referrer"
        )
        # Only the app document can request the camera. WebAssembly runs in
        # the isolated same-origin OCR worker, never in the hosted page.
        camera = "self" if request.url.path in ("/", "/index.html") else ""
        response.headers["Permissions-Policy"] = f"camera=({camera}), geolocation=()"
        if request.url.path == "/ocr/worker.min.js":
            response.headers["Content-Security-Policy"] = (
                "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'"
            )
        if not preview and request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @api.exception_handler(HTTPException)
    async def problem(request, exc):
        return error(exc.detail, exc.status_code)

    @api.exception_handler(RequestValidationError)
    async def invalid(request, exc):
        issue = exc.errors()[0]
        name = ".".join(str(k) for k in issue["loc"] if k != "body")
        return error(f"{name or 'Input'}: {issue['msg']}", 422)

    @api.exception_handler(sqlite3.OperationalError)
    async def database_error(request, exc):
        return error("Storage unavailable. Check the server and retry.", 503)

    @api.get("/api/health")
    def health():
        if preview:
            with session(api.state.db, readonly=True) as db:
                db.execute("SELECT 1 FROM migrations LIMIT 1").fetchone()
            if not (web / "index.html").is_file():
                return error("Demo unavailable.", 503)
            return {"status": "ok"}
        return {"status": "ok", "environment": "local"}

    if preview:
        api.post("/api/logout")(auth.logout)
        api.delete("/api/account")(auth.delete_account)
    else:
        api.include_router(auth.router)
        api.include_router(google_login.router)
        api.include_router(documents.router)
        admin.configure(api, admin_token)
    api.include_router(sleep.router)
    api.include_router(family.router)
    api.include_router(conversations.router)

    web = ROOT / "web" / "out"
    if web.is_dir():
        api.mount("/", StaticFiles(directory=web, html=True), name="nurtora")
    return api


app = create_app()
