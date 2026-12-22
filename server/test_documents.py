"""Fictional fixtures, isolated database and keys only."""

import base64
import os
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
import cv2
import numpy as np
import pypdfium2 as pdfium
import struct
import zlib

from .scan import append_page, photo, PNG

from .app import create_app
from .backup import restore, save, write_new
from .documents import cipher_for, entries, key_file
from .storage import session, stamp, uid


def scan(fmt="PNG", count=1):
    pixels = np.full((200, 320, 3), 240, np.uint8)
    if fmt == "PDF":
        file = BytesIO()
        with pdfium.PdfDocument.new() as doc:
            for _ in range(count):
                append_page(doc, pixels)
            doc.save(file)
        data = file.getvalue()
    else:
        data = tagged_png(pixels, b"Title\0PRIVATE-SAMPLE-TAG")
    return base64.b64encode(data).decode()


def tagged_png(pixels, tag):
    _, encoded = cv2.imencode(".png", pixels)
    data = encoded.tobytes()
    body = b"tEXt" + tag
    chunk = struct.pack(">I", len(tag)) + body + struct.pack(">I", zlib.crc32(body))
    return data[:33] + chunk + data[33:]


class Documents(unittest.TestCase):
    def revoke(self, person):
        members = self.owner.get("/api/state").json()["family"]["members"]
        rev = next(m["revision"] for m in members if m["id"] == person)
        return self.owner.delete("/api/members/" + person + "?revision=" + rev)

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        env = patch.dict(
            os.environ, NURTORA_DOCUMENT_KEY_FILE="", NURTORA_SECURE_COOKIE="0"
        )
        env.start()
        self.addCleanup(env.stop)
        self.path = Path(temp.name) / "demo.sqlite"
        self.app = create_app(self.path, uid())
        self.owner = self.client()
        child = self.demo(self.owner)["children"][0]
        self.child = child["id"]
        self.revision = child["revision"]
        self.route = "/api/children/" + self.child + "/documents"
        self.form = {
            "title": "Private sample",
            "date": stamp()[:10],
            "category": "Visit note",
            "content": scan(),
        }

    def client(self):
        client = TestClient(self.app)
        self.addCleanup(client.close)
        return client

    def demo(self, c):
        return c.post("/api/demo", json={}).json()

    def add(self, **values):
        r = self.owner.post(self.route, json=self.form | values)
        self.assertEqual(200, r.status_code, r.text[:160])
        return r.json()["items"][0]["id"]

    def test_converter_rejects_animation_and_composites_transparency(self):
        pixels = np.zeros((20, 30, 4), np.uint8)
        pixels[:, :, :3] = [0, 0, 255]
        raw = tagged_png(pixels, b"Title\0PRIVATE")
        jpeg = photo(raw)
        result = cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)
        self.assertTrue((result >= 250).all())
        anim = b"acTL" + struct.pack(">II", 2, 0)
        chunk = struct.pack(">I", 8) + anim + struct.pack(">I", zlib.crc32(anim))
        with self.assertRaises(ValueError):
            photo(raw[:33] + chunk + raw[33:])
        with self.assertRaises(ValueError):
            photo(PNG)

    def test_photo_orientation_and_jpeg_input(self):
        pixels = np.full((20, 30, 3), 200, np.uint8)
        tiff = (
            b"II"
            + struct.pack("<HIH", 42, 8, 1)
            + struct.pack("<HHIHH", 274, 3, 1, 6, 0)
            + struct.pack("<I", 0)
        )
        png = tagged_png(pixels, b"Title\0sample")
        body = b"eXIf" + tiff
        chunk = (
            struct.pack(">I", len(tiff)) + body + struct.pack(">I", zlib.crc32(body))
        )
        png = png[:33] + chunk + png[33:]
        jpeg = cv2.imencode(".jpg", pixels)[1].tobytes()
        exif = b"Exif\0\0" + tiff
        jpeg = (
            jpeg[:2] + b"\xff\xe1" + struct.pack(">H", len(exif) + 2) + exif + jpeg[2:]
        )
        for source in (png, jpeg):
            with self.subTest(source=source[:8]):
                result = cv2.imdecode(
                    np.frombuffer(photo(source), np.uint8), cv2.IMREAD_COLOR
                )
                self.assertEqual((30, 20), result.shape[:2])

    def test_photo_privacy_metadata_export_and_cascade(self):
        self.assertEqual([], self.owner.get(self.route).json()["items"])
        self.assertFalse(key_file(self.path).exists())
        ident = self.add()
        url = self.route + "/" + ident
        r = self.owner.get(url)
        self.assertEqual("image/jpeg", r.headers["content-type"])
        self.assertIn("attachment", r.headers["content-disposition"])
        self.assertEqual("no-store", r.headers["cache-control"])
        self.assertEqual(
            (200, 320),
            cv2.imdecode(np.frombuffer(r.content, np.uint8), cv2.IMREAD_COLOR).shape[
                :2
            ],
        )
        self.assertNotIn(b"PRIVATE-SAMPLE-TAG", r.content)
        with session(self.path) as db:
            meta, body = db.execute(
                "SELECT metadata,content FROM health_documents"
            ).fetchone()
            self.assertNotIn(b"Private sample", meta)
            self.assertNotIn(r.content[:64], body)
        for path in ("/api/state", "/api/export"):
            reply = self.owner.get(path)
            self.assertEqual(200, reply.status_code)
            self.assertNotIn("Private sample", reply.text)
            self.assertNotIn(ident, reply.text)
        with ZipFile(
            BytesIO(self.owner.get(self.route + "/export").content)
        ) as archive:
            self.assertIn(b"Private sample", archive.read("index.json"))
            self.assertNotIn(b"fingerprint", archive.read("index.json"))
            self.assertEqual(r.content, archive.read(ident + ".jpg"))
        self.assertEqual(409, self.owner.post(self.route, json=self.form).status_code)
        self.assertEqual(
            200,
            self.owner.delete(
                "/api/children/" + self.child + "?revision=" + self.revision
            ).status_code,
        )
        with session(self.path) as db:
            self.assertIsNone(db.execute("SELECT 1 FROM health_documents").fetchone())

    def test_pdf_flatten_pages_and_remove(self):
        import pypdfium2 as pdf

        ident = self.add(content=scan("PDF", 2))
        url = self.route + "/" + ident
        doc = self.owner.get(url)
        self.assertEqual("application/pdf", doc.headers["content-type"])
        with pdf.PdfDocument(doc.content) as result:
            self.assertEqual(2, len(result))
        self.assertEqual([], self.owner.delete(url).json()["items"])
        self.assertEqual(404, self.owner.get(url).status_code)
        self.assertEqual(404, self.owner.delete(url).status_code)
        self.assertEqual(404, self.owner.get(self.route + "/export").status_code)
        with session(self.path) as db:
            actions = {r[0] for r in db.execute("SELECT action FROM audit")}
            self.assertTrue(
                {"document.saved", "document.downloaded", "document.deleted"} <= actions
            )

    def test_role_scope_and_revocation(self):
        url = self.route + "/" + self.add()
        other = self.client()
        self.assertEqual(401, other.get(url).status_code)
        person = self.demo(other)["user"]["id"]
        self.assertEqual(404, other.get(url).status_code)
        for role in ("viewer", "caregiver", "parent"):
            invite = self.owner.post("/api/invite", json={"role": role}).json()
            response = other.post("/api/join", json={"code": invite["inviteCode"]})
            self.assertEqual(200, response.status_code)
            for path in (self.route, url, self.route + "/export"):
                self.assertEqual(
                    200 if role == "parent" else 403, other.get(path).status_code
                )
            if role != "parent":
                self.assertEqual(
                    403, other.post(self.route, json=self.form).status_code
                )
                self.assertEqual(403, other.delete(url).status_code)
            self.assertEqual(200, self.revoke(person).status_code)
            self.assertEqual(404, other.get(url).status_code)

    def test_keys_snapshot_and_binding(self):
        ident = self.add()
        key = key_file(self.path)
        original = key.read_bytes()
        backup_key = key.parent / "keys" / "snapshot.key"
        write_new(backup_key, Fernet.generate_key())
        snapshot = key.parent / "backup.enc"
        recovered = key.parent / "copy.sqlite"
        save(self.path, backup_key, snapshot)
        restore(snapshot, backup_key, recovered)
        with session(recovered) as db:
            write_new(key_file(recovered), original)
            self.assertEqual(
                ident, entries(db, cipher_for(db, recovered), self.child)[0]["id"]
            )
        key.unlink()
        self.assertEqual(503, self.owner.post(self.route, json=self.form).status_code)
        self.assertFalse(key.exists())
        key.write_bytes(Fernet.generate_key())
        self.assertEqual(503, self.owner.get(self.route).status_code)
        self.assertEqual(200, self.owner.get("/api/state").status_code)
        key.write_bytes(original)
        self.assertEqual(200, self.owner.get(self.route).status_code)
        with session(self.path) as db:
            db.execute("UPDATE health_documents SET id='wrong'")
        self.assertEqual(503, self.owner.get(self.route + "/wrong").status_code)
        self.assertEqual(503, self.owner.get(self.route).status_code)

    def test_inputs_quota_and_route_limit(self):
        for values in (
            {"content": "!"},
            {"content": scan("PDF", 7)},
            {"content": base64.b64encode(b"%PDF-bad").decode()},
            {"content": base64.b64encode(b"<script>").decode()},
            {"date": "2099-02-02"},
            {"title": "  "},
        ):
            self.assertEqual(
                422, self.owner.post(self.route, json=self.form | values).status_code
            )
        self.assertEqual(
            413, self.owner.post("/api/records", json={"note": "a" * 33000}).status_code
        )
        self.assertEqual(
            413,
            self.owner.post(self.route, json={"content": "a" * 6300000}).status_code,
        )
        with patch("server.documents.MAX_STORED", 1):
            self.assertEqual(
                413, self.owner.post(self.route, json=self.form).status_code
            )
        self.assertEqual([], self.owner.get(self.route).json()["items"])

    def test_large_photo_and_sibling_separation(self):
        # A valid PNG with a large metadata block exercises the dedicated request ceiling.
        data = tagged_png(
            np.zeros((200, 200, 3), np.uint8), b"Description\0" + b"x" * 800000
        )
        encoded = base64.b64encode(data).decode()
        self.assertGreater(len(encoded), 1000000)
        ident = self.add(content=encoded)
        response = self.owner.post(
            "/api/children", json={"name": "Sample sibling", "dob": "2023-11-05"}
        )
        sibling = next(c for c in response.json()["children"] if c["id"] != self.child)
        path = "/api/children/" + sibling["id"] + "/documents"
        self.assertEqual([], self.owner.get(path).json()["items"])
        self.assertEqual(404, self.owner.get(path + "/" + ident).status_code)
        self.assertEqual(404, self.owner.delete(path + "/" + ident).status_code)
        self.assertEqual(404, self.owner.get(path + "/export").status_code)
        self.assertEqual(200, self.owner.get(self.route + "/" + ident).status_code)
        self.assertEqual(200, self.owner.delete("/api/account").status_code)
        with session(self.path) as db:
            self.assertEqual(
                0, db.execute("SELECT count(*) FROM health_documents").fetchone()[0]
            )

    def test_recheck_parent_after_file_conversion(self):
        guest = self.client()
        actor = self.demo(guest)["user"]["id"]
        code = self.owner.post("/api/invite", json={"role": "parent"}).json()[
            "inviteCode"
        ]
        self.assertEqual(200, guest.post("/api/join", json={"code": code}).status_code)

        def revoked(content):
            self.assertEqual(200, self.revoke(actor).status_code)
            return b"fake", "test"

        with patch("server.documents.convert", side_effect=revoked):
            self.assertEqual(404, guest.post(self.route, json=self.form).status_code)
        self.assertEqual([], self.owner.get(self.route).json()["items"])

    def test_single_measurement_and_edit(self):
        payload = {
            "childId": self.child,
            "kind": "growth",
            "title": "Visit",
            "at": stamp(),
        }
        for data in ({}, {"kg": 0}, {"cm": 281}, {"headCm": True}, {"kg": "bad"}):
            self.assertEqual(
                422,
                self.owner.post(
                    "/api/records", json=payload | {"data": data}
                ).status_code,
            )
        result = self.owner.post(
            "/api/records", json=payload | {"data": {"headCm": 43.4}}
        ).json()
        record = next(r for r in result["records"] if r["title"] == "Visit")
        url = "/api/records/" + record["id"]
        self.assertEqual(
            422,
            self.owner.patch(
                url, json={"revision": record["revision"], "data": {"headCm": None}}
            ).status_code,
        )
        update = self.owner.patch(
            url,
            json={"revision": record["revision"], "data": {"headCm": None, "kg": 8}},
        ).json()
        self.assertEqual(
            {"kg": 8},
            next(r["data"] for r in update["records"] if r["id"] == record["id"]),
        )
