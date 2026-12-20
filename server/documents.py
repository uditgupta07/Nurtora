"""Encrypted, parent-scoped copies. Never include them in the general state feed."""

import base64
import binascii
import json
import os
import subprocess
import sys
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from threading import BoundedSemaphore
from typing import Literal
from zipfile import ZipFile

from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import Field

from .auth import Input, cookie, limit
from .backup import write_new
from .family import valid_date
from .storage import account, audit, check, child_access, session, stamp, uid

router = APIRouter(prefix="/api/children/{child}/documents")
MAX_SOURCE = 4 * 1024 * 1024
MAX_STORED = 16 * 1024 * 1024
MAX_FILES = 30
WORKERS = BoundedSemaphore(2)
PROOF = b"Nurtora health documents v1"
LOCKED = "Documents are locked. Ask the workspace owner to restore the original document key."
DAMAGED = "This saved copy could not be verified. Check the workspace backup."


class Upload(Input):
    title: str = Field(min_length=1, max_length=100)
    category: Literal[
        "Visit note", "Vaccination card", "Test result", "Prescription", "Other"
    ]
    date: str = Field(min_length=10, max_length=10)
    content: str = Field(min_length=1, max_length=4 * ((MAX_SOURCE + 2) // 3))


def parent(db, req, child):
    user, family, role = account(db, cookie(req))
    check(role in ("owner", "parent"))
    child_access(db, family, child, user)
    return user


def key_file(path):
    return Path(
        os.environ.get("NURTORA_DOCUMENT_KEY_FILE") or (str(path) + ".documents.key")
    )


def cipher_for(db, path, create=False):
    proof = db.execute("SELECT proof FROM document_store").fetchone()
    key = key_file(path)
    try:
        if not proof:
            check(
                not db.execute("SELECT 1 FROM health_documents LIMIT 1").fetchone(),
                LOCKED,
                503,
            )
            if not create:
                return None
            # Only a write transaction can initialise the key. Never replace an existing key.
            if not key.exists():
                write_new(key, Fernet.generate_key())
        check(key.stat().st_size == 44, LOCKED, 503)
        cipher = Fernet(key.read_bytes())
        if proof:
            check(cipher.decrypt(proof[0]) == PROOF, LOCKED, 503)
        else:
            db.execute(
                "INSERT INTO document_store VALUES(1,?)", (cipher.encrypt(PROOF),)
            )
        return cipher
    except (OSError, ValueError, InvalidToken):
        raise HTTPException(503, LOCKED) from None


def seal(cipher, child, ident, kind, data):
    return cipher.encrypt(f"{child}/{ident}/{kind}/".encode() + data)


def unseal(cipher, child, row, kind):
    prefix = f"{child}/{row['id']}/{kind}/".encode()
    try:
        data = cipher.decrypt(row[kind])
    except InvalidToken:
        raise HTTPException(503, DAMAGED) from None
    check(data.startswith(prefix), DAMAGED, 503)
    return data[len(prefix) :]


def entries(db, cipher, child):
    items = []
    for row in db.execute(
        "SELECT id, metadata FROM health_documents WHERE child=?", (child,)
    ):
        data = json.loads(unseal(cipher, child, row, "metadata"))
        items.append(dict(data, id=row["id"]))
    return sorted(items, key=lambda x: x["date"], reverse=True)


def public(item):
    return {k: v for k, v in item.items() if k != "fingerprint"}


def folder(items):
    return {
        "items": [public(i) for i in items],
        "used": sum(i["size"] for i in items),
        "capacity": MAX_STORED,
        "limit": MAX_FILES,
    }


def convert(content):
    try:
        raw = base64.b64decode(content, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(422, "Choose a valid file.") from None
    check(len(raw) <= MAX_SOURCE, "Choose a file up to 4 MB.", 413)
    check(
        raw.startswith((b"%PDF-", b"\xff\xd8\xff", b"\x89PNG\r\n\x1a\n")),
        "Choose a PDF, JPEG or PNG.",
        422,
    )
    check(
        WORKERS.acquire(blocking=False),
        "Two scans are being prepared. Try again shortly.",
        429,
    )
    try:
        result = subprocess.run(
            [sys.executable, "-I", str(Path(__file__).with_name("scan.py"))],
            check=False,
            input=raw,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            timeout=15,
            env={
                k: v
                for k, v in os.environ.items()
                if k.upper() in {"SYSTEMROOT", "PATH", "TEMP", "TMP", "WINDIR"}
            },
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except (subprocess.TimeoutExpired, OSError):
        raise HTTPException(
            503, "Couldn’t prepare this copy. Try again with a smaller scan."
        ) from None
    finally:
        WORKERS.release()
    check(
        result.returncode != 2, "The saved copy exceeds 5 MB. Try a smaller scan.", 413
    )
    check(
        result.returncode == 0
        and result.stdout.startswith((b"%PDF-", b"\xff\xd8\xff")),
        "Choose a readable PDF (up to 6 pages, no password) or a single photo up to 16 megapixels.",
        422,
    )
    return result.stdout, sha256(raw).hexdigest()


@router.get("")
def list_documents(child: str, req: Request):
    with session(req.app.state.db, readonly=True) as db:
        parent(db, req, child)
        return folder(entries(db, cipher_for(db, req.app.state.db), child))


@router.post("")
def add_document(child: str, payload: Upload, req: Request):
    path = req.app.state.db
    with session(path, readonly=True) as db:
        actor = parent(db, req, child)
    check(
        payload.title.strip() and payload.title.strip().isprintable(),
        "Give this document a short title.",
        422,
    )
    check(
        valid_date(payload.date) and "1900-01-01" <= payload.date <= stamp()[:10],
        "Use a valid document date up to today.",
        422,
    )
    limit(req, "document", actor, attempts=20)
    scan, fingerprint = convert(payload.content)
    with session(path) as db:
        check(parent(db, req, child) == actor)
        cipher = cipher_for(db, path, create=True)
        items = entries(db, cipher, child)
        check(
            all(i["fingerprint"] != fingerprint for i in items),
            "This file is already saved for this child.",
            409,
        )
        check(
            len(items) < MAX_FILES
            and sum(i["size"] for i in items) + len(scan) <= MAX_STORED,
            "This folder is full. Download and remove an older document first.",
            413,
        )
        ident = uid()
        meta = {
            "title": payload.title.strip(),
            "category": payload.category,
            "date": payload.date,
            "size": len(scan),
            "format": "pdf" if scan.startswith(b"%PDF-") else "jpg",
            "fingerprint": fingerprint,
        }
        db.execute(
            "INSERT INTO health_documents(id,child,metadata,content) VALUES(?,?,?,?)",
            (
                ident,
                child,
                seal(cipher, child, ident, "metadata", json.dumps(meta).encode()),
                seal(cipher, child, ident, "content", scan),
            ),
        )
        audit(db, actor, "document.saved")
        return folder(entries(db, cipher, child))


def attachment(content, mime, filename):
    return Response(
        content,
        media_type=mime,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "Cross-Origin-Resource-Policy": "same-origin",
        },
    )


@router.get("/export")
def export_documents(child: str, req: Request):
    with session(req.app.state.db) as db:
        actor = parent(db, req, child)
        cipher = cipher_for(db, req.app.state.db)
        items = entries(db, cipher, child)
        check(items, "No documents saved yet.", 404)
        out = BytesIO()
        with ZipFile(out, "w") as archive:
            archive.writestr(
                "index.json",
                json.dumps(folder(items)["items"], ensure_ascii=False, indent=2),
            )
            for row in db.execute(
                "SELECT id,content FROM health_documents WHERE child=?", (child,)
            ):
                content = unseal(cipher, child, row, "content")
                ext = "pdf" if content.startswith(b"%PDF-") else "jpg"
                archive.writestr(row["id"] + "." + ext, content)
        audit(db, actor, "documents.exported")
        return attachment(out.getvalue(), "application/zip", "nurtora-documents.zip")


@router.get("/{ident}")
def download(child: str, ident: str, req: Request):
    with session(req.app.state.db) as db:
        actor = parent(db, req, child)
        row = db.execute(
            "SELECT id,content FROM health_documents WHERE child=? AND id=?",
            (child, ident),
        ).fetchone()
        check(row, "Document unavailable.", 404)
        content = unseal(cipher_for(db, req.app.state.db), child, row, "content")
        audit(db, actor, "document.downloaded")
        mime, ext = (
            ("application/pdf", "pdf")
            if content.startswith(b"%PDF-")
            else ("image/jpeg", "jpg")
        )
        return attachment(content, mime, "nurtora-" + ident + "." + ext)


@router.delete("/{ident}")
def remove(child: str, ident: str, req: Request):
    with session(req.app.state.db) as db:
        actor = parent(db, req, child)
        cipher = cipher_for(db, req.app.state.db)
        check(
            db.execute(
                "DELETE FROM health_documents WHERE child=? AND id=?", (child, ident)
            ).rowcount,
            "Document unavailable.",
            404,
        )
        audit(db, actor, "document.deleted")
        return folder(entries(db, cipher, child))
