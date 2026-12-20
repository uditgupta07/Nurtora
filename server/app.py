"""Nurtora API and same-origin PWA host (serve on loopback only)."""

import os
import re
import sqlite3
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import admin, auth, conversations, documents, family, google_login, sleep
from .storage import ROOT, initialize


def error(message, status):
    return JSONResponse(
        {"error": message}, status_code=status, headers={"Cache-Control": "no-store"}
    )


def create_app(path=None, admin_token=None):
    api = FastAPI(
        title="Nurtora",
        version="0.1.0",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url=None,
    )
    api.state.db = Path(
        path or os.getenv("NURTORA_DB") or ROOT / ".local" / "nurtora.sqlite"
    )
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

    @api.middleware("http")
    async def safe_request(request: Request, call_next):
        if request.headers.get("host", "").lower() not in hosts:
            return error("Unexpected host. Check NURTORA_ORIGIN.", 403)
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            if (
                request.headers.get("origin")
                and request.headers["origin"] not in origins
            ):
                return error("Untrusted request origin.", 403)
            if request.headers.get("sec-fetch-site") == "cross-site":
                return error("Cross-site request rejected.", 403)
            upload = request.method == "POST" and re.fullmatch(
                r"/api/children/[a-f0-9]{32}/documents", request.url.path
            )
            maximum = 6 * 1024 * 1024 if upload else 32768
            length = request.headers.get("content-length", "0")
            if (
                "transfer-encoding" in request.headers
                or not length.isdecimal()
                or len(length) > 7
                or int(length) > maximum
            ):
                return error("Request too large.", 413)
            if (
                int(length) > 0
                and request.headers.get("content-type", "").split(";")[0].strip()
                != "application/json"
            ):
                return error("Send JSON.", 415)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = "camera=(), geolocation=()"
        if request.url.path.startswith("/api/"):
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
        return {"status": "ok", "environment": "local"}

    api.include_router(auth.router)
    api.include_router(google_login.router)
    api.include_router(sleep.router)
    api.include_router(family.router)
    api.include_router(documents.router)
    api.include_router(conversations.router)
    admin.configure(api, admin_token)

    web = ROOT / "web" / "out"
    if web.is_dir():
        api.mount("/", StaticFiles(directory=web, html=True), name="nurtora")
    return api


app = create_app()
