"""Synthetic Render boundary and restart tests. No external connections."""

import os
import secrets
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from .app import create_app
from .storage import ROOT, session


class Hosted(unittest.TestCase):
    origin = "https://preview.onrender.com"

    def setUp(self):
        self.code = secrets.token_urlsafe(32) + "="
        env = patch.dict(
            os.environ,
            RENDER="true",
            RENDER_EXTERNAL_HOSTNAME="preview.onrender.com",
            NURTORA_DEMO_CODE=self.code,
            NURTORA_SECURE_COOKIE="0",
            NURTORA_ORIGIN="https://untrusted.test",
        )
        env.start()
        self.addCleanup(env.stop)
        self.app = self.new()
        self.c = self.client(self.app)

    def new(self):
        api = create_app()
        self.addCleanup(api.state.preview.cleanup)
        return api

    def client(self, api):
        client = TestClient(
            api,
            base_url=self.origin,
            headers={"Origin": self.origin},
            follow_redirects=False,
        )
        self.addCleanup(client.close)
        return client

    def enter(self, c):
        response = c.post("/access", data={"code": self.code})
        self.assertEqual(303, response.status_code)
        cookie = response.headers["set-cookie"].lower()
        for part in [
            "__host-nurtora=",
            "httponly",
            "secure",
            "samesite=strict",
            "path=/",
            "max-age=14400",
        ]:
            self.assertIn(part, cookie)
        state = c.get("/api/state")
        self.assertEqual(200, state.status_code)
        self.assertEqual("private, no-store", state.headers["cache-control"])
        return state.json()

    def test_fail_closed(self):
        for key, value in [
            ("RENDER_EXTERNAL_HOSTNAME", "other.test"),
            ("NURTORA_DEMO_CODE", ""),
            ("NURTORA_DEMO_CODE", "short"),
        ]:
            with patch.dict(os.environ, {key: value}):
                with self.assertRaises(RuntimeError):
                    create_app()
        self.assertEqual(
            403, self.c.get("/", headers={"host": "localhost"}).status_code
        )
        self.assertEqual(
            403, self.c.get("/", headers={"x-forwarded-proto": "http"}).status_code
        )
        internal = "http://preview.onrender.com/"
        self.assertEqual(403, self.c.get(internal).status_code)
        self.assertEqual(
            200,
            self.c.get(internal, headers={"x-forwarded-proto": "https"}).status_code,
        )
        for origin in ["https://untrusted.test", "null", ""]:
            self.assertEqual(
                403,
                self.c.post(
                    "/access", headers={"origin": origin}, data={"code": self.code}
                ).status_code,
            )
        self.assertEqual(
            413, self.c.post("/access", data={"code": "x" * 1024}).status_code
        )
        self.assertEqual(
            403, self.c.post("/access", data={"code": "wrong"}).status_code
        )
        for path in [
            "/api/state",
            "/api/admin",
            "/api/export",
            "/api/docs",
            "/index.html",
            "/sw.js",
            "/mark.svg",
        ]:
            self.assertEqual(401, self.c.get(path).status_code)
        self.assertEqual(401, self.c.post("/api/demo", json={}).status_code)
        self.assertIn("Invitation access code", self.c.get("/").text)
        with session(self.app.state.db) as db:
            self.assertEqual(0, db.execute("SELECT COUNT(*) FROM users").fetchone()[0])

    def test_restricted_routes_and_session(self):
        s = self.enter(self.c)
        self.assertTrue(s["user"]["demo"])
        self.assertEqual("Mira", s["children"][0]["name"])
        if (ROOT / "web/out/index.html").is_file():
            self.assertEqual({"status": "ok"}, self.c.get("/api/health").json())
            self.assertEqual(200, self.c.get("/").status_code)
        folder = "/api/children/" + s["children"][0]["id"] + "/documents"
        for path in [
            folder,
            "/api/admin",
            "/api/admin/overview",
            "/api/docs",
            "/api/openapi.json",
            "/api/google",
        ]:
            self.assertEqual(404, self.c.get(path).status_code)
        for path in [
            folder,
            "/api/register",
            "/api/login",
            "/api/demo",
            "/api/forgot",
            "/api/google",
        ]:
            self.assertIn(self.c.post(path, json={}).status_code, (404, 405))
        self.assertEqual(
            403,
            self.c.patch(
                "/api/user",
                json={
                    "revision": s["user"]["revision"],
                    "preferences": {"allowRemote": True},
                },
            ).status_code,
        )
        self.assertEqual(
            403,
            self.c.patch(
                "/api/user",
                json={
                    "revision": s["user"]["revision"],
                    "preferences": {"allowGemini": True},
                },
            ).status_code,
        )
        self.assertEqual(200, self.c.post("/api/logout", json={}).status_code)
        self.assertEqual(401, self.c.get("/api/state").status_code)

    def test_isolation_and_reset(self):
        s = self.enter(self.c)
        other = self.client(self.app)
        second = self.enter(other)
        self.assertNotEqual(s["family"]["id"], second["family"]["id"])
        self.assertEqual(
            404,
            other.post(
                "/api/records",
                json={
                    "childId": s["children"][0]["id"],
                    "kind": "note",
                    "title": "Test",
                },
            ).status_code,
        )
        replacement = self.new()
        self.assertNotEqual(self.app.state.db, replacement.state.db)
        self.assertNotEqual(str(self.app.state.db), os.getenv("NURTORA_DB"))
        fresh = self.client(replacement)
        fresh.cookies.update(self.c.cookies)
        self.assertEqual(401, fresh.get("/api/state").status_code)
        self.assertNotEqual(s["family"]["id"], self.enter(fresh)["family"]["id"])

    def test_entry_limit(self):
        for _ in range(30):
            self.assertEqual(
                403, self.c.post("/access", data={"code": "bad"}).status_code
            )
        self.assertEqual(429, self.c.post("/access", data={"code": "bad"}).status_code)
