"""Run from repository root with python -m unittest server.test_api."""

import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from .app import create_app
from .cleanup import cleanup
from .storage import CARE_CATEGORIES, KINDS, PARENT_ONLY, PRIVATE, digest, session, uid


class TestWorkspace(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        environment = patch.dict(
            os.environ,
            NURTORA_MAIL="local",
            NURTORA_SECURE_COOKIE="0",
            NORA_PROVIDER="local",
            NURTORA_REVIEWER_TOKEN="",
            NURTORA_REVIEWER_NAME="",
            NURTORA_RECIPE_MODE="demo",
        )
        environment.start()
        self.addCleanup(environment.stop)
        self.path = Path(folder.name) / "families.db"
        self.admin = uid()
        self.headers = {"authorization": "Bearer " + self.admin}
        self.app = create_app(self.path, self.admin)
        self.c = self.client()

    def client(self):
        c = TestClient(self.app)
        self.addCleanup(c.close)
        return c

    def ok(self, response):
        self.assertEqual(200, response.status_code, response.text[:300])
        return response.json()

    def demo(self, client=None):
        return self.ok((client or self.c).post("/api/demo", json={}))

    def test_booking_lifecycle_and_permissions(self):
        child = self.demo()["children"][0]["id"]
        first = "2035-05-01T09:00"
        second = "2035-05-01T11:30"

        def book(at=first, client=self.c, who=child, **extra):
            return client.post(
                "/api/records",
                json=dict(
                    kind="booking",
                    childId=who,
                    at=at,
                    title="Simulated booking",
                    data=dict(
                        expert="baby",
                        demo=True,
                        topic="Fictional visit",
                        remindBefore=15,
                        **extra,
                    ),
                ),
            )

        def find(state, at):
            return next(
                r for r in state["records"] if r["kind"] == "booking" and r["at"] == at
            )

        self.assertEqual(book(status="accepted").status_code, 403)
        b = find(self.ok(book()), first)
        self.assertEqual(b["data"]["status"], "requested")
        other = self.client()
        sibling = self.demo(other)["children"][0]["id"]
        self.assertEqual(book(first, other, sibling).status_code, 409)
        route = "/api/bookings/" + b["id"]
        operator = "/api/admin/bookings/" + b["id"]

        def act(action, admin=False, **kw):
            return self.c.patch(
                operator if admin else route,
                json={"revision": b["revision"], "action": action, **kw},
                headers=self.headers if admin else {},
            )

        self.assertEqual(act("accept").status_code, 403)
        self.assertEqual(act("confirm", True).status_code, 403)
        self.assertIn(
            self.c.patch(
                operator, json=dict(action="accept", revision=b["revision"])
            ).status_code,
            [401, 403],
        )
        self.assertEqual(
            self.c.delete(
                "/api/records/" + b["id"] + "?revision=" + b["revision"]
            ).status_code,
            403,
        )
        guest = self.client()
        self.demo(guest)
        code = self.ok(
            self.c.post("/api/invite", json=dict(role="caregiver", childId=child))
        )["inviteCode"]
        shared = self.ok(guest.post("/api/join", json={"code": code}))
        self.assertFalse(
            any(r["kind"] in {"booking", "growth"} for r in shared["records"])
        )
        self.assertEqual(book(second, guest).status_code, 403)
        self.assertIn(
            guest.patch(
                route, json=dict(action="cancel", revision=b["revision"])
            ).status_code,
            [403, 404],
        )
        self.assertEqual(
            guest.patch(
                "/api/children/" + child,
                json=dict(revision="x", profile=dict(videoConsent=True)),
            ).status_code,
            403,
        )
        queue = self.ok(act("propose", True, at=second))["bookings"]
        self.assertNotIn("Fictional visit", str(queue))
        self.assertEqual(book(second).status_code, 409)
        self.assertEqual(act("confirm").status_code, 409)
        b = find(self.ok(self.c.get("/api/state")), first)
        self.assertEqual(b["data"]["status"], "reschedule proposed")
        b = find(self.ok(act("confirm")), second)
        self.assertEqual(b["data"]["status"], "rescheduled")
        self.assertEqual(b["data"]["remindBefore"], 15)
        self.assertEqual(act("complete", True).status_code, 409)
        with patch("server.bookings.stamp", return_value="2036-01-01T00:00"):
            self.ok(act("complete", True))
        b = find(self.ok(self.c.get("/api/state")), second)
        self.assertEqual(b["data"]["status"], "completed")
        self.assertEqual(act("cancel").status_code, 409)
        for decision in ("decline", "accept"):
            b = next(
                r
                for r in self.ok(book())["records"]
                if r["kind"] == "booking" and r["data"].get("status") == "requested"
            )
            route = "/api/bookings/" + b["id"]
            operator = "/api/admin/bookings/" + b["id"]
            self.ok(act(decision, True))
            b = next(
                r
                for r in self.ok(self.c.get("/api/state"))["records"]
                if r["id"] == b["id"]
            )
            self.assertEqual(
                b["data"]["status"], "declined" if decision == "decline" else "accepted"
            )
        cancelled = next(
            r for r in self.ok(act("cancel"))["records"] if r["id"] == b["id"]
        )
        self.assertEqual(cancelled["data"]["status"], "cancelled")
        self.ok(book())

    def test_screen_preferences_and_notice_validation(self):
        from .storage import stamp

        self.demo()
        state = self.ok(
            self.c.post(
                "/api/children",
                json=dict(
                    name="Sample", dob="2022-01-01", profile=dict(allergies=["Milk"])
                ),
            )
        )
        child = next(c for c in state["children"] if c["name"] == "Sample")

        def change(**kwargs):
            return self.c.patch(
                "/api/children/" + child["id"],
                json=dict(revision=child["revision"], **kwargs),
            )

        for bad in (
            dict(videoConsent=1),
            dict(videoMinutes=12),
            dict(videoLanguage="unknown"),
        ):
            self.assertEqual(change(profile=bad).status_code, 422)
        state = self.ok(
            change(
                profile=dict(
                    videoConsent=True,
                    videoMinutes=10,
                    videoLanguage="Hindi",
                    videoGoal="Language",
                )
            )
        )
        self.assertEqual(change(profile=dict(videoConsent=False)).status_code, 409)
        child = next(c for c in state["children"] if c["name"] == "Sample")
        self.assertTrue(child["profile"]["videoConsent"])
        self.assertEqual(child["profile"]["allergies"], ["Milk"])
        younger = self.ok(change(dob=stamp()[:10]))
        self.assertFalse(
            next(c for c in younger["children"] if c["name"] == "Sample")[
                "profile"
            ].get("videoConsent")
        )
        for lead in (-1, 0, 30, 1440, True, -5, 90):
            response = self.c.post(
                "/api/records",
                json=dict(
                    kind="appointment",
                    childId=child["id"],
                    title="Sample appointment",
                    data=dict(remindBefore=lead),
                ),
            )
            self.assertEqual(
                response.status_code, 200 if lead in (-1, 0, 30, 1440) else 422
            )

    def test_label_camera_and_worker_policy_are_scoped(self):
        page = self.c.get("/").headers
        self.assertEqual(page["permissions-policy"], "camera=(self), geolocation=()")
        self.assertNotIn("wasm-unsafe-eval", page.get("content-security-policy", ""))
        worker = self.c.get("/ocr/worker.min.js").headers
        self.assertIn("wasm-unsafe-eval", worker["content-security-policy"])
        self.assertIn("connect-src 'self'", worker["content-security-policy"])
        self.assertIn(
            "camera=()", self.c.get("/api/state").headers["permissions-policy"]
        )

    def test_pending_invitation_control(self):
        self.demo()
        guest = self.client()
        self.demo(guest)

        def invite():
            return self.ok(self.c.post("/api/invite", json={"role": "viewer"}))

        first, second = invite(), invite()
        pending = second["family"]["invitations"]
        self.assertEqual(len(pending), 2)
        self.assertNotIn("digest", str(pending))
        self.assertNotIn(first["inviteCode"], str(pending))
        route = "/api/invitations/" + pending[1]["id"]
        self.assertEqual(404, guest.delete(route).status_code)
        self.assertEqual(
            [pending[0]], self.ok(self.c.delete(route))["family"]["invitations"]
        )
        self.assertEqual(
            404, guest.post("/api/join", json={"code": first["inviteCode"]}).status_code
        )
        accepted = self.ok(guest.post("/api/join", json={"code": second["inviteCode"]}))
        self.assertNotIn("invitations", accepted["family"])
        self.assertEqual(
            404, self.c.delete("/api/invitations/" + pending[0]["id"]).status_code
        )
        expired = invite()
        self.assertEqual(
            403,
            guest.delete(
                "/api/invitations/" + expired["family"]["invitations"][0]["id"]
            ).status_code,
        )
        with session(self.path) as db:
            db.execute("UPDATE invitations SET valid_until=0")
        self.assertEqual([], self.ok(self.c.get("/api/state"))["family"]["invitations"])

    def test_selected_children_never_widen(self):
        base = self.demo()
        guest = self.client()
        own = self.demo(guest)

        def add(name):
            return self.ok(
                self.c.post("/api/children", json={"name": name, "dob": "2024-01-01"})
            )["children"][-1]

        a, b, c = base["children"][0], add("B"), add("C")
        ids = [a["id"], c["id"]]
        grant = {"role": "caregiver", "childIds": ids, "categories": ["sleep"]}
        for bad in (
            {"childIds": []},
            {"childIds": ids + ids},
            {"childId": a["id"]},
            {"role": "parent"},
        ):
            self.assertEqual(
                422, self.c.post("/api/invite", json=grant | bad).status_code
            )
        self.assertEqual(
            404,
            self.c.post(
                "/api/invite", json=grant | {"childIds": [own["children"][0]["id"]]}
            ).status_code,
        )

        def invite():
            return self.ok(self.c.post("/api/invite", json=grant))["inviteCode"]

        self.ok(guest.post("/api/join", json={"code": invite()}))
        add("Later")

        def visible():
            return [x["id"] for x in self.ok(guest.get("/api/export"))["children"]]

        self.assertEqual(ids, visible())
        for child, status in [(b, 404), (c, 200)]:
            self.assertEqual(
                status,
                guest.post(
                    "/api/sleep/start", json={"childId": child["id"], "label": "Nap"}
                ).status_code,
            )
        person = own["user"]["id"]

        def member():
            return next(
                m
                for m in self.ok(self.c.get("/api/state"))["family"]["members"]
                if m["id"] == person
            )

        old = member()["revision"]
        route = "/api/members/" + person

        def change(selection):
            self.ok(
                self.c.patch(
                    route + "/access",
                    json={
                        "childIds": selection,
                        "revision": member()["revision"],
                        "categories": ["sleep"],
                    },
                )
            )

        change([b["id"]])
        self.assertEqual([b["id"]], visible())
        self.assertEqual([], self.ok(guest.get("/api/state"))["timers"])
        change(ids)
        self.assertEqual(409, self.c.delete(route + "?revision=" + old).status_code)
        pending = invite()
        for child, expected in [(a, [c["id"]]), (c, [own["children"][0]["id"]])]:
            self.ok(
                self.c.delete(
                    "/api/children/" + child["id"] + "?revision=" + child["revision"]
                )
            )
            self.assertEqual(expected, visible())
        self.assertEqual(
            404, guest.post("/api/join", json={"code": pending}).status_code
        )

    def test_required_revisions_and_consent_conflict(self):
        base = self.demo()
        rev = base["user"]["revision"]
        for key in ["children", "records"]:
            route = "/api/" + key + "/" + base[key][0]["id"]
            self.assertEqual(409, self.c.patch(route, json={}).status_code)
            self.assertEqual(409, self.c.delete(route).status_code)
        latest = self.ok(
            self.c.patch("/api/user", json={"revision": rev, "name": "Updated"})
        )
        for stale in [None, rev]:
            self.assertEqual(
                409,
                self.c.patch(
                    "/api/user",
                    json={"revision": stale, "preferences": {"memoryEnabled": True}},
                ).status_code,
            )
        self.assertEqual(latest["user"], self.ok(self.c.get("/api/state"))["user"])

    def test_category_grants_cover_shared_records_and_timer(self):
        from .storage import stamp

        self.assertEqual(
            KINDS - PRIVATE - PARENT_ONLY, set().union(*CARE_CATEGORIES.values())
        )
        base = self.demo()
        child = base["children"][0]["id"]
        member = self.client()
        person = self.demo(member)["user"]["id"]
        records = base["records"]
        sleep = next(r for r in records if r["kind"] == "sleep")
        task = next(r for r in records if r["kind"] == "task")
        timer = self.ok(
            self.c.post(
                "/api/sleep/start",
                json={"childId": child, "label": "Nap", "at": stamp()},
            )
        )["timers"][0]
        for bad in (["unknown"], ["feeding", "feeding"]):
            self.assertEqual(
                422,
                self.c.post(
                    "/api/invite", json={"role": "caregiver", "categories": bad}
                ).status_code,
            )
        self.assertEqual(
            422,
            self.c.post(
                "/api/invite", json={"role": "parent", "categories": ["feeding"]}
            ).status_code,
        )
        code = self.ok(
            self.c.post(
                "/api/invite",
                json={"role": "caregiver", "childId": child, "categories": ["feeding"]},
            )
        )["inviteCode"]
        shared = self.ok(member.post("/api/join", json={"code": code}))
        self.assertEqual(["feeding"], shared["family"]["categories"])
        self.assertTrue(shared["records"])
        self.assertTrue(
            all(r["kind"] in CARE_CATEGORIES["feeding"] for r in shared["records"])
        )
        self.assertEqual([], shared["timers"])
        self.assertNotIn(sleep["id"], member.get("/api/export").text)
        self.assertNotIn(task["id"], member.get("/api/export").text)
        self.assertEqual(
            404,
            member.patch(
                "/api/records/" + task["id"], json={"title": "Blocked"}
            ).status_code,
        )
        self.assertEqual(404, member.delete("/api/records/" + sleep["id"]).status_code)
        self.assertEqual(
            403,
            member.post(
                "/api/sleep/finish",
                json={"childId": child, "timerId": timer["id"], "discard": True},
            ).status_code,
        )
        self.assertEqual(
            403,
            member.post(
                "/api/routines",
                json={
                    "childId": child,
                    "day": stamp()[:10],
                    "items": [{"title": "Blocked", "time": "09:00"}],
                },
            ).status_code,
        )
        self.assertEqual(
            403,
            member.post(
                "/api/records",
                json={"childId": child, "kind": "note", "title": "Blocked"},
            ).status_code,
        )
        visible = self.ok(
            member.post(
                "/api/records",
                json={"childId": child, "kind": "feed", "title": "Sample feeding"},
            )
        )
        saved = next(r for r in visible["records"] if r["title"] == "Sample feeding")
        self.ok(
            member.post(
                "/api/records",
                json={
                    "childId": child,
                    "kind": "wellbeing",
                    "title": "Private check-in",
                },
            )
        )
        self.assertNotIn("Private check-in", self.c.get("/api/state").text)
        owner_state = self.ok(self.c.get("/api/state"))
        grant = next(m for m in owner_state["family"]["members"] if m["id"] == person)
        route = "/api/members/" + person + "/access"
        self.assertEqual(
            403,
            member.patch(
                route, json={"categories": None, "revision": grant["revision"]}
            ).status_code,
        )
        updated = self.ok(
            self.c.patch(
                route, json={"categories": ["sleep"], "revision": grant["revision"]}
            )
        )
        self.assertEqual(
            409,
            self.c.patch(
                route, json={"categories": None, "revision": grant["revision"]}
            ).status_code,
        )
        fresh = self.ok(member.get("/api/state"))
        self.assertEqual(["sleep"], fresh["family"]["categories"])
        self.assertEqual(timer["id"], fresh["timers"][0]["id"])
        self.assertEqual(404, member.delete("/api/records/" + saved["id"]).status_code)
        self.ok(
            member.post(
                "/api/sleep/finish",
                json={"childId": child, "timerId": timer["id"], "discard": True},
            )
        )
        grant = next(m for m in updated["family"]["members"] if m["id"] == person)
        self.ok(
            self.c.patch(route, json={"categories": [], "revision": grant["revision"]})
        )
        private_only = self.ok(member.get("/api/state"))
        self.assertEqual(["wellbeing"], [r["kind"] for r in private_only["records"]])
        self.assertEqual(child, private_only["children"][0]["id"])
        self.assertIn("allergies", private_only["children"][0]["profile"])

    def test_viewer_categories_and_child_profile_conflicts(self):
        base = self.demo()
        child = base["children"][0]
        route = "/api/children/" + child["id"]
        second = self.client()
        self.demo(second)
        invite = self.ok(self.c.post("/api/invite", json={"role": "parent"}))
        shared = self.ok(second.post("/api/join", json={"code": invite["inviteCode"]}))
        self.assertEqual(child["revision"], shared["children"][0]["revision"])
        saved = self.ok(
            second.patch(
                route,
                json={"revision": child["revision"], "profile": {"allergies": ["Egg"]}},
            )
        )["children"][0]
        self.assertNotEqual(child["revision"], saved["revision"])
        self.assertEqual(
            409,
            self.c.patch(
                route,
                json={"revision": child["revision"], "profile": {"allergies": []}},
            ).status_code,
        )
        self.assertEqual(
            409, self.c.delete(route + "?revision=" + child["revision"]).status_code
        )
        self.assertEqual(
            ["Egg"],
            self.ok(self.c.get("/api/state"))["children"][0]["profile"]["allergies"],
        )
        self.ok(
            self.c.patch(
                route, json={"revision": saved["revision"], "name": "Mira sample"}
            )
        )
        invite = self.ok(
            self.c.post("/api/invite", json={"role": "viewer", "categories": ["sleep"]})
        )
        viewer = self.ok(second.post("/api/join", json={"code": invite["inviteCode"]}))
        self.assertTrue(viewer["records"])
        self.assertTrue(all(r["kind"] == "sleep" for r in viewer["records"]))
        self.assertNotIn("revision", viewer["children"][0])
        self.assertEqual(
            403,
            second.post(
                "/api/records",
                json={"childId": child["id"], "kind": "sleep", "title": "Sample"},
            ).status_code,
        )
        self.assertEqual(403, second.patch(route, json={"name": "Blocked"}).status_code)

    def test_restoring_original_values_does_not_restore_old_revisions(self):
        initial = self.demo()
        for collection, field in (("children", "name"), ("records", "title")):
            with self.subTest(collection=collection):
                original = initial[collection][0]
                url = "/api/" + collection + "/" + original["id"]

                def change(item, value):
                    return self.c.patch(
                        url, json={"revision": item["revision"], field: value}
                    )

                def find(snapshot):
                    return next(
                        item
                        for item in snapshot[collection]
                        if item["id"] == original["id"]
                    )

                updated = find(self.ok(change(original, "Temporary edit")))
                restored = find(self.ok(change(updated, original[field])))
                self.assertNotEqual(original["revision"], restored["revision"])
                self.assertEqual(409, change(original, "Stale write").status_code)
                self.assertEqual(
                    409,
                    self.c.delete(
                        url, params={"revision": original["revision"]}
                    ).status_code,
                )
                self.assertEqual(restored, find(self.ok(self.c.get("/api/state"))))

    def test_note_sharing_is_atomic_scoped_and_versioned(self):
        child = self.demo()["children"][0]["id"]
        sibling = self.ok(
            self.c.post("/api/children", json={"name": "Sibling", "dob": "2023-07-04"})
        )["children"]
        other = next(c["id"] for c in sibling if c["id"] != child)
        guest, viewer, parent = self.client(), self.client(), self.client()
        person = self.demo(guest)["user"]["id"]
        self.demo(viewer)
        self.demo(parent)

        def join(client, role):
            body = {"role": role}
            if role != "parent":
                body.update(childId=child, categories=["daily"])
            code = self.ok(self.c.post("/api/invite", json=body))["inviteCode"]
            self.ok(client.post("/api/join", json={"code": code}))

        join(guest, "caregiver")
        join(viewer, "viewer")
        join(parent, "parent")

        def grant():
            return next(
                m["revision"]
                for m in self.ok(self.c.get("/api/state"))["family"]["members"]
                if m["id"] == person
            )

        reader = grant()
        body = {
            "kind": "note",
            "childId": child,
            "title": "Quiet reading",
            "noteReaders": [reader],
        }
        for invalid in (dict(body, childId=other), dict(body, noteReaders=["unknown"])):
            self.assertEqual(409, self.c.post("/api/records", json=invalid).status_code)
        self.assertEqual(
            422, self.c.post("/api/records", json=dict(body, kind="mood")).status_code
        )
        self.assertNotIn("Quiet reading", self.c.get("/api/state").text)
        for client in (guest, parent):
            self.assertEqual(403, client.post("/api/records", json=body).status_code)

        def note(snapshot):
            return next(r for r in snapshot["records"] if r["title"] == "Quiet reading")

        first = note(self.ok(self.c.post("/api/records", json=body)))
        url = "/api/records/" + first["id"]
        self.assertEqual([reader], first["noteReaders"])
        for client in (guest, parent):
            self.assertNotIn("noteReaders", note(self.ok(client.get("/api/export"))))
        for path in ("/api/state", "/api/export"):
            self.assertNotIn("Quiet reading", viewer.get(path).text)
        self.assertEqual(
            403,
            parent.patch(
                url, json={"revision": first["revision"], "noteReaders": None}
            ).status_code,
        )
        self.ok(
            parent.patch(
                url, json={"revision": first["revision"], "data": {"note": "A story"}}
            )
        )
        current = note(self.ok(self.c.get("/api/state")))
        self.assertEqual([reader], current["noteReaders"])
        self.assertEqual(
            409,
            self.c.patch(
                url, json={"revision": first["revision"], "noteReaders": None}
            ).status_code,
        )
        with patch("server.nora.answer", return_value={"text": "Example"}) as answer:
            self.ok(
                viewer.post(
                    "/api/nora", json={"childId": child, "question": "Any ideas?"}
                )
            )
            self.assertNotIn("Quiet reading", str(answer.call_args))
        for categories in ([], ["daily"]):
            self.ok(
                self.c.patch(
                    "/api/members/" + person + "/access",
                    json={"revision": grant(), "categories": categories},
                )
            )
            self.assertNotIn("Quiet reading", guest.get("/api/state").text)
        self.assertEqual([], note(self.ok(self.c.get("/api/state")))["noteReaders"])
        self.assertEqual(
            409,
            self.c.patch(
                url, json={"revision": current["revision"], "noteReaders": [reader]}
            ).status_code,
        )
        current = note(
            self.ok(
                self.c.patch(
                    url,
                    json={"revision": current["revision"], "noteReaders": [grant()]},
                )
            )
        )
        note(self.ok(guest.get("/api/state")))
        self.ok(self.c.delete("/api/members/" + person, params={"revision": grant()}))
        join(guest, "caregiver")
        self.assertNotIn("Quiet reading", guest.get("/api/export").text)
        shared = note(
            self.ok(
                self.c.patch(
                    url, json={"revision": current["revision"], "noteReaders": None}
                )
            )
        )
        note(self.ok(viewer.get("/api/state")))
        self.assertEqual(
            409,
            self.c.delete(url, params={"revision": current["revision"]}).status_code,
        )
        self.ok(self.c.delete(url, params={"revision": shared["revision"]}))
        with session(self.path) as db:
            self.assertIsNone(
                db.execute(
                    "SELECT 1 FROM note_sharing WHERE record=?", (first["id"],)
                ).fetchone()
            )

        del body["noteReaders"]
        original = note(self.ok(guest.post("/api/records", json=body)))
        url = "/api/records/" + original["id"]
        change = {"revision": original["revision"], "noteReaders": []}
        self.assertEqual(403, guest.patch(url, json=change).status_code)
        private = note(self.ok(self.c.patch(url, json=change)))
        self.assertNotEqual(original["revision"], private["revision"])
        self.assertNotIn("Quiet reading", guest.get("/api/export").text)
        self.assertEqual(
            404,
            guest.patch(
                url, json={"revision": private["revision"], "title": "Edited"}
            ).status_code,
        )
        self.assertEqual(
            404, guest.delete(url, params={"revision": private["revision"]}).status_code
        )

    @patch.dict(
        os.environ,
        NORA_PROVIDER="gemini",
        NORA_GEMINI_AUTHORIZED="true",
        GEMINI_API_KEY="synthetic-fixture",
        GEMINI_GENERATION_MODEL="gemini-test",
        GEMINI_EMBEDDING_MODEL="",
    )
    @patch("server.nora_providers.client_for")
    def test_gemini_consent_and_context(self, factory):
        from types import SimpleNamespace

        state = self.demo()
        child = state["children"][0]["id"]
        body = {
            "childId": child,
            "question": "Play with Mira, secret text",
            "allowRemote": True,
        }

        def ask(client):
            return self.ok(client.post("/api/nora", json=body))["messages"][0]["answer"]

        def preference(client, **prefs):
            rev = self.ok(client.get("/api/state"))["user"]["revision"]
            self.ok(
                client.patch("/api/user", json={"revision": rev, "preferences": prefs})
            )

        preference(self.c, allowRemote=True)
        self.assertEqual(ask(self.c)["provider"], "local")
        self.ok(
            self.c.patch(
                "/api/admin/flags/external_ai",
                json={"enabled": True},
                headers=self.headers,
            )
        )
        self.assertEqual(ask(self.c)["provider"], "local")
        guest = self.client()
        self.demo(guest)
        preference(guest, allowGemini=True)
        code = self.ok(
            self.c.post("/api/invite", json={"role": "caregiver", "childId": child})
        )["inviteCode"]
        self.ok(guest.post("/api/join", json={"code": code}))
        self.assertEqual(ask(guest)["provider"], "local")
        factory.assert_not_called()
        preference(self.c, allowGemini=True)
        generate = factory.return_value.__enter__.return_value.models.generate_content
        generate.return_value = SimpleNamespace(
            text='{"start":"story","next":"sound"}',
            candidates=[SimpleNamespace(finish_reason="STOP")],
        )
        answer = ask(self.c)
        self.assertEqual(answer["provider"], "gemini")
        self.assertTrue(answer["evidence"])
        overview = self.ok(self.c.get("/api/admin/overview", headers=self.headers))
        self.assertEqual(overview["noraUsage"]["requests"], 1)
        self.assertNotIn("secret text", str(overview))
        self.assertEqual(
            answer, self.ok(self.c.get("/api/state"))["messages"][0]["answer"]
        )
        for private in ["Mira", "secret text", child, "synthetic-fixture"]:
            self.assertNotIn(private, str(generate.call_args))
        self.assertNotIn("synthetic-fixture", self.c.get("/api/export").text)

        def withdraw(**kwargs):
            preference(self.c, allowGemini=False)
            return generate.return_value

        generate.side_effect = withdraw
        before = self.ok(self.c.get("/api/state"))["messages"]
        self.assertEqual(409, self.c.post("/api/nora", json=body).status_code)
        self.assertEqual(before, self.ok(self.c.get("/api/state"))["messages"])
        self.assertEqual(ask(self.c)["provider"], "local")
        self.assertEqual(generate.call_count, 2)

    def test_nora_rechecks_category_changes_before_saving_response(self):
        child = self.demo()["children"][0]["id"]
        guest = self.client()
        person = self.demo(guest)["user"]["id"]
        invite = self.ok(
            self.c.post(
                "/api/invite", json={"role": "caregiver", "categories": ["feeding"]}
            )
        )
        self.ok(guest.post("/api/join", json={"code": invite["inviteCode"]}))
        grant = next(
            m
            for m in self.ok(self.c.get("/api/state"))["family"]["members"]
            if m["id"] == person
        )

        def answer_then_restrict(*args, **kwargs):
            self.ok(
                self.c.patch(
                    "/api/members/" + person + "/access",
                    json={"categories": [], "revision": grant["revision"]},
                )
            )
            return {"text": "Sample response based on earlier context"}

        with patch("server.nora.answer", side_effect=answer_then_restrict):
            reply = guest.post(
                "/api/nora", json={"childId": child, "question": "What happened today?"}
            )
        self.assertEqual(409, reply.status_code)
        self.assertEqual([], self.ok(guest.get("/api/state"))["messages"])

    def test_routine_edit_conflict_and_repeat(self):
        state = self.demo()
        child = state["children"][0]["id"]
        other = self.client()
        self.demo(other)
        invite = self.ok(self.c.post("/api/invite", json={"role": "caregiver"}))
        self.ok(other.post("/api/join", json={"code": invite["inviteCode"]}))
        day = "2030-03-03"
        url = "/api/routines"
        data = {
            "childId": child,
            "day": day,
            "baseline": {},
            "items": [
                {
                    "time": "10:00",
                    "title": "Story",
                    "autoPlay": True,
                    "subtitle": "stale play",
                },
                {"time": "12:00", "title": "Visit", "kind": "appointment"},
            ],
        }
        created = self.ok(self.c.post(url, json=data))

        def rows(state):
            return {r["kind"]: r for r in state["records"] if r["at"].startswith(day)}

        first = rows(created)
        self.assertEqual("", first["task"]["data"]["subtitle"])
        self.assertEqual({"task", "appointment"}, set(first))
        baseline = {r["id"]: r["revision"] for r in first.values()}
        entry = first["task"]
        edit = dict(
            data,
            baseline=baseline,
            items=[
                {"time": "14:00", "title": "Outside"},
                {"time": "11:00", "title": "New game", "id": entry["id"]},
            ],
        )
        self.ok(
            other.patch(
                "/api/records/" + entry["id"],
                json={"revision": entry["revision"], "data": {"skipped": True}},
            )
        )
        self.assertEqual(409, self.c.post(url, json=edit).status_code)
        latest = self.ok(self.c.get("/api/state"))
        self.assertEqual(2, sum(r["at"].startswith(day) for r in latest["records"]))
        self.assertTrue(rows(latest)["task"]["data"]["skipped"])
        copy = {
            "childId": child,
            "day": "2030-03-04",
            "sourceDay": day,
            "sourceRevisions": {entry["id"]: entry["revision"]},
            "items": [data["items"][0]],
        }
        self.assertEqual(409, self.c.post(url, json=copy).status_code)
        current = rows(latest)["task"]
        self.ok(
            other.patch(
                "/api/records/" + entry["id"],
                json={"revision": current["revision"], "data": {"skipped": False}},
            )
        )
        self.assertEqual(409, self.c.post(url, json=edit).status_code)
        latest = rows(self.ok(self.c.get("/api/state")))
        edit["baseline"] = {r["id"]: r["revision"] for r in latest.values()}
        result = self.ok(other.post(url, json=edit))
        changed = next(r for r in result["records"] if r["id"] == entry["id"])
        self.assertEqual("New game", changed["title"])
        self.assertFalse(changed["mine"])
        self.assertEqual(
            first["appointment"]["revision"], rows(result)["appointment"]["revision"]
        )

    def test_install_routine_is_atomic_and_family_scoped(self):
        user = self.demo()
        child = user["children"][0]["id"]
        data = {
            "day": "2032-10-05",
            "childId": child,
            "items": [
                {
                    "title": "Lunch",
                    "time": "13:00",
                    "mealSlot": "Lunch",
                    "subtitle": "old idea",
                },
                {"title": "Play", "time": "29:70"},
            ],
        }
        url = "/api/routines"
        self.assertEqual(422, self.c.post(url, json=data).status_code)
        data["items"][1]["time"] = "16:30"
        other = self.client()
        self.demo(other)
        self.assertEqual(404, other.post(url, json=data).status_code)
        rows = self.ok(self.c.post(url, json=data))["records"]
        saved = [r for r in rows if r["at"].startswith(data["day"])]
        self.assertEqual(len(saved), 2)
        self.assertTrue(all(not r["data"]["done"] for r in saved))
        self.assertEqual(saved[-1]["data"]["subtitle"], "")
        self.assertEqual(self.c.post(url, json=data).status_code, 409)

    @patch.dict(os.environ, GOOGLE_CLIENT_ID="unit-test.apps.googleusercontent.com")
    @patch("server.google_login.verified_token")
    def test_google_nonce_identity_and_email_collision(self, verify):
        path = "/api/auth/google"

        def challenge():
            challenge = self.ok(self.c.post(path + "/start", json={}))
            verify.return_value = dict(
                email="testing@example.invalid",
                sub="one",
                given_name="Test",
                email_verified=True,
                nonce=challenge["nonce"],
            )
            return dict(
                nonce=challenge["nonce"], credential="synthetic-token", consent=True
            )

        data = challenge()
        self.assertEqual(self.client().post(path, json=data).status_code, 401)
        user = self.ok(self.c.post(path, json=data))["user"]
        self.assertEqual(user["name"], "Test")
        self.assertEqual(self.c.post(path, json=data).status_code, 401)
        self.ok(self.c.post("/api/logout", json={}))
        self.assertEqual(
            self.c.post(
                "/api/login", json=dict(email=user["email"], password="not-password")
            ).status_code,
            401,
        )
        data = challenge()
        verify.return_value["sub"] = "different"
        self.assertEqual(self.c.post(path, json=data).status_code, 409)
        data = challenge()
        verify.return_value["nonce"] = "wrong"
        self.assertEqual(self.c.post(path, json=data).status_code, 401)
        self.assertEqual(
            self.ok(self.c.post(path, json=challenge()))["user"]["id"], user["id"]
        )
        self.ok(self.c.delete("/api/account"))

    def test_demo_persists_after_reopening_database(self):
        s = self.demo()
        self.assertTrue(s["user"]["demo"])
        self.assertEqual("Mira", s["children"][0]["name"])
        routines = [r for r in s["records"] if r["kind"] == "task"]
        self.assertEqual(2, sum(r["data"]["done"] for r in routines))
        target = routines[0]
        update = self.c.patch(
            "/api/records/" + target["id"],
            json={"revision": target["revision"], "data": {"done": True}},
        )
        self.ok(update)
        with TestClient(create_app(self.path, self.admin)) as c:
            c.cookies.update(self.c.cookies)
            loaded = self.ok(c.get("/api/state"))
        restored = next(r for r in loaded["records"] if r["id"] == target["id"])
        self.assertTrue(restored["data"]["done"])
        self.assertEqual(target["data"]["icon"], restored["data"]["icon"])
        with session(self.path) as db:
            self.assertEqual([], db.execute("PRAGMA foreign_key_check").fetchall())
            self.assertEqual("ok", db.execute("PRAGMA integrity_check").fetchone()[0])

    def test_registration_login_reset_revoke_export_and_delete(self):
        c = self.c
        email = "parent@example.invalid"
        creds = {"email": email, "password": "a private passphrase"}
        registration = dict(creds, name="Tara", consent=True)
        self.assertEqual(
            422,
            c.post("/api/register", json=dict(registration, consent=False)).status_code,
        )
        code = self.ok(c.post("/api/register", json=registration))["code"]
        self.assertEqual(401, c.post("/api/login", json=creds).status_code)
        response = c.post("/api/verify", json={"email": email, "code": code})
        self.assertEqual([], self.ok(response)["children"])
        self.assertIn("HttpOnly", response.headers["set-cookie"])
        self.assertIn("samesite=strict", response.headers["set-cookie"].lower())
        self.assertEqual(
            400, c.post("/api/verify", json={"email": email, "code": code}).status_code
        )
        other = self.client()
        self.ok(other.post("/api/login", json=creds))
        self.ok(c.post("/api/logout"))
        self.assertEqual(401, c.get("/api/state").status_code)
        with patch("builtins.print"):
            self.assertNotIn(
                "code", self.ok(other.post("/api/forgot", json={"email": email}))
            )
        code = self.ok(c.post("/api/forgot", json={"email": email}))["code"]
        self.ok(
            c.post(
                "/api/reset",
                json={"email": email, "code": code, "password": "Reset passphrase"},
            )
        )
        self.assertEqual(401, other.get("/api/state").status_code)
        self.assertEqual(401, other.post("/api/login", json=creds).status_code)
        self.ok(
            c.patch(
                "/api/user",
                json={
                    "revision": c.get("/api/state").json()["user"]["revision"],
                    "preferences": {"memoryEnabled": True},
                },
            )
        )
        exported = self.ok(c.get("/api/export"))
        self.assertNotIn("password", exported["user"])
        self.assertEqual(2, len(exported["consent"]))
        self.ok(c.delete("/api/account"))
        self.assertEqual(401, c.get("/api/state").status_code)
        with session(self.path) as db:
            for table in ("users", "sessions", "families", "members", "consent_events"):
                self.assertEqual(
                    0, db.execute("SELECT count(*) FROM " + table).fetchone()[0]
                )

    def test_onboarding_measurements_are_atomic_and_dated(self):
        self.demo()
        child = {"name": "Aru", "dob": "2025-01-01", "relationship": "Father"}
        weight = {"value": 10, "unit": "lb", "date": "2025-02-01"}
        height = {"value": 24, "unit": "in", "date": "2025-03-01"}
        for invalid in (
            {"weight": weight | {"value": True}},
            {"weight": weight | {"value": -2}},
            {"weight": weight | {"value": 250}},
            {"weight": weight | {"unit": "cm"}},
            {"height": height | {"date": "2024-12-31"}},
            {"height": height | {"date": "2099-01-01"}},
            {"height": height | {"date": "2025-02-31"}},
            {"height": height | {"value": 200}},
            {"height": {"unit": "cm", "value": 50}},
            {"relationship": "  "},
            {"profile": {"clinicianConfirmed": True}},
            {"profile": {"conditions": ["invalid"]}},
            {"profile": {"feedingMethod": "unknown"}},
            {"profile": {"shareEmergency": "true"}},
        ):
            with self.subTest(invalid=invalid):
                self.assertEqual(
                    422, self.c.post("/api/children", json=child | invalid).status_code
                )
        self.assertEqual(1, len(self.ok(self.c.get("/api/state"))["children"]))
        self.ok(
            self.c.post("/api/children", json=dict(child, weight=weight, height=height))
        )
        saved = self.ok(self.c.get("/api/state"))
        new = saved["children"][-1]
        self.assertEqual("Father", new["relationship"])
        self.assertEqual({"allergies": []}, new["profile"])
        entries = [r for r in saved["records"] if r["childId"] == new["id"]]
        self.assertEqual(2, len(entries))
        self.assertEqual(
            ("2025-03-01", 61), (entries[0]["at"][:10], entries[0]["data"]["cm"])
        )
        self.assertEqual(
            ("2025-02-01", 4.54), (entries[1]["at"][:10], entries[1]["data"]["kg"])
        )
        self.assertEqual(
            422,
            self.c.patch(
                "/api/records/" + entries[0]["id"],
                json={"revision": entries[0]["revision"], "at": "2024-12-12T00:00"},
            ).status_code,
        )
        self.assertEqual(
            422,
            self.c.patch(
                "/api/children/" + new["id"],
                json={"revision": new["revision"], "dob": "2025-02-03"},
            ).status_code,
        )

    def test_relationship_is_private_scoped_and_never_grants_access(self):
        sibling = self.demo()["children"][0]
        profile = {
            "medications": "Private medicine",
            "conditions": "Private condition",
            "clinicianNotes": "Private report",
            "feedingMethod": "Formula",
            "emergency": "Private contact",
            "allergies": ["Egg"],
            "languages": "Hindi",
        }
        child = self.ok(
            self.c.post(
                "/api/children",
                json={
                    "name": "Aru",
                    "dob": "2025-01-01",
                    "relationship": "Mother",
                    "profile": profile,
                    "weight": {"value": 5, "unit": "kg", "date": "2025-02-01"},
                },
            )
        )["children"][-1]
        for role in ("viewer", "caregiver", "parent"):
            guest = self.client()
            self.demo(guest)
            invite = {"role": role}
            if role != "parent":
                invite["childId"] = child["id"]
            code = self.ok(self.c.post("/api/invite", json=invite))["inviteCode"]
            self.ok(
                guest.post("/api/join", json={"code": code, "relationship": "Nanny"})
            )
            data = self.ok(guest.get("/api/export"))
            visible = data["children"][-1]
            self.assertEqual("Nanny", visible["relationship"])
            self.assertEqual(role, data["family"]["role"])
            self.assertEqual(["Egg"], visible["profile"]["allergies"])
            if role == "parent":
                self.assertEqual(profile, visible["profile"])
                self.assertTrue(any(r["kind"] == "growth" for r in data["records"]))
                continue
            self.assertEqual(
                {"allergies": ["Egg"], "languages": "Hindi"}, visible["profile"]
            )
            self.assertFalse(any(r["kind"] == "growth" for r in data["records"]))
            patch = {
                "relationship": "Mother",
                "relationshipRevision": visible["relationshipRevision"],
            }
            url = "/api/children/" + child["id"]
            changed = self.ok(guest.patch(url + "/relationship", json=patch))
            self.assertEqual(role, changed["family"]["role"])
            self.assertEqual(
                409, guest.patch(url + "/relationship", json=patch).status_code
            )
            self.assertEqual(
                404,
                guest.patch(
                    "/api/children/" + sibling["id"] + "/relationship", json=patch
                ).status_code,
            )
            self.assertEqual(
                403, guest.patch(url, json={"profile": profile}).status_code
            )
        self.assertEqual(child, self.ok(self.c.get("/api/state"))["children"][-1])

    def test_invited_signup_requires_a_grant(self):
        owner = self.demo()
        guest = self.client()
        registration = {
            "email": "helper@example.invalid",
            "password": "sample-passphrase",
            "name": "Helper",
            "consent": True,
            "inviteOnly": True,
        }
        code = self.ok(guest.post("/api/register", json=registration))["code"]
        data = self.ok(
            guest.post(
                "/api/verify", json={"email": registration["email"], "code": code}
            )
        )
        self.assertTrue(data["user"]["inviteOnly"])
        self.assertEqual([], data["children"])
        self.assertEqual(
            ["invited adult"],
            [row["purpose"] for row in self.ok(guest.get("/api/export"))["consent"]],
        )
        self.assertEqual(
            403,
            guest.post(
                "/api/children",
                json={"name": "Aru", "dob": "2025-01-01", "relationship": "Mother"},
            ).status_code,
        )
        invitation = self.ok(self.c.post("/api/invite", json={"role": "viewer"}))
        joined = self.ok(
            guest.post(
                "/api/join",
                json={"code": invitation["inviteCode"], "relationship": "Grandparent"},
            )
        )
        self.assertEqual(owner["children"][0]["id"], joined["children"][0]["id"])
        self.assertEqual("viewer", joined["family"]["role"])

    def test_profile_and_validation(self):
        c = self.c
        self.demo()
        child = {
            "name": "Ira",
            "dob": "2025-10-20",
            "profile": {"allergies": ["Egg", "egg"], "diet": "Vegetarian"},
        }
        saved = self.ok(c.post("/api/children", json=child))["children"][-1]
        self.assertEqual(["Egg"], saved["profile"]["allergies"])
        route = "/api/children/" + saved["id"]
        updated = self.ok(
            c.patch(route, json={"revision": saved["revision"], "name": "Isha"})
        )["children"][-1]
        self.assertEqual("Isha", updated["name"])
        self.assertEqual(saved["profile"], updated["profile"])
        self.assertEqual(
            422,
            c.patch(
                route, json={"revision": updated["revision"], "dob": "2090-12-31"}
            ).status_code,
        )
        event = {
            "childId": saved["id"],
            "kind": "sleep",
            "title": "Morning nap",
            "data": {"minutes": 60},
        }
        for data in (
            {"note": {"nested": "bad"}},
            {"items": "wrong type"},
            {"icon": "name"},
            {"done": "yes"},
        ):
            self.assertEqual(
                422, c.post("/api/records", json=dict(event, data=data)).status_code
            )
        for payload in (
            dict(event, at="2025-02-29T08:00"),
            dict(event, kind="other"),
            dict(event, title=" "),
            dict(event, data={"minutes": -1}),
        ):
            self.assertEqual(422, c.post("/api/records", json=payload).status_code)
        self.ok(c.post("/api/records", json=event))
        remaining = self.ok(c.delete(route + "?revision=" + updated["revision"]))
        self.assertEqual(1, len(remaining["children"]))
        self.assertFalse(any(r["childId"] == saved["id"] for r in remaining["records"]))

    def test_plan_trial_coupon_history_and_cleanup(self):
        base = self.demo()
        trial = {
            "revision": base["subscription"]["revision"],
            "plan": "Premium",
            "cycle": "annual",
            "trial": True,
            "coupon": "grow20",
        }
        data = self.ok(self.c.post("/api/subscription", json=trial))["subscription"]
        self.assertTrue(data["trialEnds"])
        self.assertEqual("GROW20", data["history"][0]["coupon"])
        trial["revision"] = data["revision"]
        self.assertEqual(409, self.c.post("/api/subscription", json=trial).status_code)
        with session(self.path) as db:
            db.execute("UPDATE subscriptions SET trialEnds='2000-01-01'")
        self.assertEqual(
            "Free", self.ok(self.c.get("/api/state"))["subscription"]["plan"]
        )
        self.assertEqual(
            409,
            self.c.post(
                "/api/subscription",
                json={"plan": "Family", "revision": data["revision"]},
            ).status_code,
        )
        self.assertEqual(
            data["history"],
            self.ok(self.c.get("/api/state"))["subscription"]["history"],
        )
        self.assertEqual(0, cleanup(self.path, 0, True))
        self.ok(self.c.post("/api/logout"))
        self.assertEqual(1, cleanup(self.path, 0))
        self.assertEqual(1, cleanup(self.path, 0, True))
        self.assertEqual(0, cleanup(self.path, 0))

    def test_sleep_timer_and_emergency_visibility(self):
        from .storage import stamp
        from datetime import datetime, timedelta

        child = self.demo()["children"][0]["id"]
        member = self.client()
        self.demo(member)
        profile = {"emergency": "Demo contact", "medical": "Private detail"}
        edit = "/api/children/" + child
        self.ok(
            self.c.patch(
                edit,
                json={
                    "revision": self.c.get("/api/state").json()["children"][0][
                        "revision"
                    ],
                    "profile": profile,
                },
            )
        )

        def join(role):
            code = self.ok(self.c.post("/api/invite", json={"role": role}))[
                "inviteCode"
            ]
            return self.ok(member.post("/api/join", json={"code": code}))

        def start_time(minutes):
            return (
                datetime.fromisoformat(stamp()) - timedelta(minutes=minutes)
            ).isoformat(timespec="minutes")

        payload = dict(childId=child, label="Nap", at=start_time(42))
        endpoint = "/api/sleep/start"
        self.assertEqual(404, member.post(endpoint, json=payload).status_code)
        self.assertNotIn("emergency", join("caregiver")["children"][0]["profile"])
        self.ok(
            self.c.patch(
                edit,
                json={
                    "revision": self.c.get("/api/state").json()["children"][0][
                        "revision"
                    ],
                    "profile": {"shareEmergency": True},
                },
            )
        )
        allowed = self.ok(member.get("/api/state"))["children"][0]["profile"]
        self.assertEqual(allowed["emergency"], "Demo contact")
        self.assertNotIn("medical", allowed)
        self.assertEqual(
            422,
            member.post(endpoint, json=dict(payload, at=start_time(-15))).status_code,
        )
        timer = self.ok(member.post(endpoint, json=payload))["timers"][0]
        self.assertEqual(409, self.c.post(endpoint, json=payload).status_code)
        stop = "/api/sleep/finish"
        body = dict(timerId=timer["id"], childId=child)
        self.assertNotIn("emergency", join("viewer")["children"][0]["profile"])
        self.assertEqual(403, member.post(stop, json=body).status_code)
        done = self.ok(self.c.post(stop, json=body))
        self.assertEqual([], done["timers"])
        logs = [r for r in done["records"] if r["title"] == "Nap"]
        self.assertEqual(len(logs), 1)
        self.assertIn(logs[0]["data"]["minutes"], [42, 43])
        self.assertEqual(409, self.c.post(stop, json=body).status_code)

    def test_scoped_siblings_stale_updates_and_deletion(self):
        base = self.demo()
        first = base["children"][0]["id"]
        second = self.ok(
            self.c.post("/api/children", json={"name": "Sibling", "dob": "2023-11-08"})
        )["children"][1]["id"]
        self.ok(self.c.post("/api/sleep/start", json=dict(childId=second, label="Nap")))
        record = dict(childId=second, kind="task", title="Restricted activity")
        saved = self.ok(self.c.post("/api/records", json=record))["records"]
        hidden = next(r for r in saved if r["childId"] == second)
        member = self.client()
        own = self.demo(member)

        def join(scope):
            invitation = self.ok(
                self.c.post("/api/invite", json=dict(role="caregiver", childId=scope))
            )
            return self.ok(
                member.post("/api/join", json=dict(code=invitation["inviteCode"]))
            )

        join(None)
        private = self.ok(
            member.post(
                "/api/nora", json=dict(childId=second, question="Help with play")
            )
        )["messages"][0]["id"]
        shared = join(first)
        self.assertEqual([first], [x["id"] for x in shared["children"]])
        self.assertEqual([], shared["messages"])
        self.assertEqual([], shared["timers"])
        self.assertNotIn(second, member.get("/api/export").text)
        self.assertEqual(
            404,
            member.patch("/api/messages/" + private, json={"saved": True}).status_code,
        )
        self.assertEqual(404, member.delete("/api/messages/" + private).status_code)
        self.assertEqual(404, member.post("/api/records", json=record).status_code)
        self.assertEqual(
            404,
            member.patch(
                "/api/records/" + hidden["id"], json={"title": "changed"}
            ).status_code,
        )
        self.assertEqual(404, member.delete("/api/records/" + hidden["id"]).status_code)
        self.assertEqual(
            404,
            member.post(
                "/api/nora", json=dict(childId=second, question="Play?")
            ).status_code,
        )
        self.assertEqual(
            404,
            member.post(
                "/api/sleep/start", json=dict(childId=second, label="Nap")
            ).status_code,
        )
        first_task = next(r for r in shared["records"] if r["kind"] == "task")
        route = "/api/records/" + first_task["id"]
        body = {"title": "Updated", "revision": first_task["revision"]}
        self.ok(member.patch(route, json=body))
        self.assertEqual(409, self.c.patch(route, json=body).status_code)
        self.assertEqual(
            409, self.c.delete(route + "?revision=" + body["revision"]).status_code
        )
        self.ok(
            self.c.delete(
                "/api/children/"
                + first
                + "?revision="
                + base["children"][0]["revision"]
            )
        )
        self.assertEqual(
            own["family"]["id"], self.ok(member.get("/api/state"))["family"]["id"]
        )

    def test_cross_family_isolation_and_temporary_access(self):
        owner = self.c
        first = self.demo()
        child = first["children"][0]["id"]
        member = self.client()
        other = self.demo(member)
        self.assertNotEqual(first["family"]["id"], other["family"]["id"])
        target = "/api/records/" + first["records"][0]["id"]
        record = {"kind": "note", "title": "Checked in", "childId": child}
        self.assertEqual(404, member.post("/api/records", json=record).status_code)
        self.assertEqual(404, member.delete(target).status_code)
        self.assertEqual(404, member.delete("/api/children/" + child).status_code)
        self.assertEqual(
            404,
            member.post(
                "/api/nora", json={"childId": child, "question": "Play?"}
            ).status_code,
        )
        self.ok(owner.post("/api/records", json=dict(record, kind="memory")))
        question = self.ok(
            owner.post("/api/nora", json={"childId": child, "question": "Play?"})
        )
        message_id = question["messages"][0]["id"]
        code = self.ok(
            owner.post(
                "/api/invite", json={"role": "caregiver", "expires": "2099-01-01"}
            )
        )["inviteCode"]
        guest = self.ok(member.post("/api/join", json={"code": code}))
        self.assertEqual(404, member.post("/api/join", json={"code": code}).status_code)
        self.assertEqual("caregiver", guest["family"]["role"])
        self.assertFalse(
            any(r["kind"] in {"memory", "growth"} for r in guest["records"])
        )
        self.assertEqual([], guest["messages"])
        self.assertEqual(404, member.delete("/api/messages/" + message_id).status_code)
        self.assertEqual(
            403,
            member.patch("/api/children/" + child, json={"name": "Sam"}).status_code,
        )
        self.assertEqual(
            403, member.post("/api/invite", json={"role": "parent"}).status_code
        )
        self.assertEqual(
            403, member.post("/api/subscription", json={"plan": "Free"}).status_code
        )
        self.assertEqual(
            403,
            member.post("/api/records", json=dict(record, kind="growth")).status_code,
        )
        self.ok(member.post("/api/records", json=record))
        rev = next(
            m["revision"]
            for m in owner.get("/api/state").json()["family"]["members"]
            if m["id"] == other["user"]["id"]
        )
        self.ok(
            owner.delete("/api/members/" + other["user"]["id"] + "?revision=" + rev)
        )
        self.assertEqual(404, member.post("/api/records", json=record).status_code)
        self.assertEqual(
            other["family"]["id"], self.ok(member.get("/api/state"))["family"]["id"]
        )
        code = self.ok(owner.post("/api/invite", json={"role": "viewer"}))["inviteCode"]
        self.ok(member.post("/api/join", json={"code": code}))
        self.assertEqual(403, member.post("/api/records", json=record).status_code)
        with session(self.path) as db:
            db.execute("UPDATE members SET expires='2001-01-01' WHERE role='viewer'")
        self.assertEqual(
            other["family"]["id"], self.ok(member.get("/api/state"))["family"]["id"]
        )

    def test_upgrade_plan_and_answer_versions(self):
        import shutil
        from . import storage

        prior = self.path.parent / "prior"
        migrations = prior / "migrations"
        migrations.mkdir(parents=True)
        for file in Path(storage.__file__).with_name("migrations").glob("*.sql"):
            if file.name < "012":
                shutil.copy(file, migrations)
        path = prior / "existing.db"
        with patch.object(storage, "__file__", str(prior / "storage.py")):
            storage.initialize(path)
        with session(path) as db:
            owner = storage.new_family(db, "Demo", "demo@example.test", demo=True)
            storage.seed(db, owner)
            child, family = db.execute("SELECT id,family FROM children").fetchone()
            db.execute(
                "INSERT INTO sessions VALUES(?,?,?)",
                (digest("test"), owner, storage.instant() + 300),
            )
            db.execute(
                "UPDATE subscriptions SET cycle='annual',coupon='GROW20' WHERE family=?",
                (family,),
            )
            db.execute(
                "INSERT INTO plan_changes(family,plan,cycle,coupon,at) VALUES(?,'Family','annual','GROW20',?)",
                (family, storage.stamp()),
            )
            db.execute(
                """INSERT INTO messages VALUES(?,?,?,?,'Play?','{}','chat','Quick answer','English',1,'helpful')""",
                (uid(), child, owner, storage.stamp()),
            )
        for _ in range(2):
            storage.initialize(path)
            with session(path) as db:
                result = storage.state(db, "test")
                self.assertEqual(
                    "ok", db.execute("PRAGMA integrity_check").fetchone()[0]
                )
                self.assertFalse(db.execute("PRAGMA foreign_key_check").fetchall())
            sub = result["subscription"]
            answer = result["messages"][0]
            self.assertEqual("annual", sub["cycle"])
            self.assertEqual("GROW20", sub["history"][0]["coupon"])
            self.assertTrue(answer["saved"])
            self.assertEqual("helpful", answer["feedback"])
            self.assertTrue(answer["revision"] and sub["revision"])

    def test_owner_and_operator_share_one_plan_version(self):
        base = self.demo()
        other = self.client()
        independent = self.demo(other)["subscription"]
        original = base["subscription"]
        route = "/api/admin/accounts/" + base["user"]["id"] + "/plan"

        def admin(**data):
            return self.c.patch(route, json=data, headers=self.headers)

        def current():
            return self.ok(self.c.get("/api/state"))["subscription"]

        def change(**data):
            return self.c.post("/api/subscription", json=data)

        self.assertEqual(401, self.c.patch(route, json={"plan": "Free"}).status_code)
        self.assertEqual(409, admin(plan="Free").status_code)
        self.assertEqual(409, change(plan="Free").status_code)
        self.assertEqual(original, current())
        premium = self.ok(
            change(
                plan="Premium",
                cycle="annual",
                coupon="grow20",
                revision=original["revision"],
            )
        )["subscription"]
        self.assertEqual(
            409, admin(plan="Free", revision=original["revision"]).status_code
        )
        self.assertEqual(premium, current())
        accounts = self.ok(admin(plan="Family", revision=premium["revision"]))[
            "accounts"
        ]
        account = next(a for a in accounts if a["id"] == base["user"]["id"])
        restored = current()
        self.assertEqual(account["planRevision"], restored["revision"])
        self.assertEqual("Family", restored["plan"])
        self.assertEqual(
            ["Family", "Premium"], [r["plan"] for r in restored["history"]]
        )
        for stale in [original, premium, independent]:
            self.assertEqual(
                409, change(plan="Free", revision=stale["revision"]).status_code
            )
        self.assertEqual(restored, current())
        self.assertEqual(independent, self.ok(other.get("/api/state"))["subscription"])
        cancelled = self.ok(change(plan="Free", revision=restored["revision"]))[
            "subscription"
        ]
        self.assertEqual("Free", cancelled["plan"])
        self.assertEqual(3, len(cancelled["history"]))

    def test_bookmarks_and_feedback_are_versioned_per_answer(self):
        base = self.demo()

        def ask():
            return self.ok(
                self.c.post(
                    "/api/nora",
                    json={
                        "question": "Play ideas?",
                        "childId": base["children"][0]["id"],
                    },
                )
            )["messages"][0]

        first, other = ask(), ask()

        def mark(m, **fields):
            return self.c.patch(
                "/api/messages/" + m["id"],
                json={"revision": m.get("revision"), **fields},
            )

        def read(m):
            return next(
                row
                for row in self.ok(self.c.get("/api/state"))["messages"]
                if row["id"] == m["id"]
            )

        self.assertEqual(
            409,
            self.c.patch(
                "/api/messages/" + first["id"], json={"saved": True}
            ).status_code,
        )
        self.ok(mark(first, saved=True))
        self.assertEqual(409, mark(first, feedback="Stale").status_code)
        self.ok(mark(read(first), saved=False))
        self.assertEqual(409, mark(first, saved=True).status_code)
        previous = read(first)
        self.ok(mark(previous, feedback="Unclear answer"))
        self.assertEqual(409, mark(previous, saved=True).status_code)
        self.ok(mark(read(first), saved=True))
        self.assertEqual("Unclear answer", read(first)["feedback"])
        self.assertTrue(read(first)["saved"])
        self.ok(mark(other, saved=True))
        last = read(first)
        route = "/api/messages/" + first["id"]
        self.assertEqual(409, self.c.delete(route).status_code)
        self.assertEqual(
            409,
            self.c.delete(route, params={"revision": previous["revision"]}).status_code,
        )
        self.assertEqual(last, read(first))
        self.ok(self.c.delete(route, params={"revision": last["revision"]}))
        self.assertEqual(404, mark(last, feedback="helpful").status_code)
        self.assertEqual(
            [other["id"]],
            [m["id"] for m in self.ok(self.c.get("/api/state"))["messages"]],
        )

    def test_revoked_message_edits_do_not_reveal_revision(self):
        base = self.demo()
        guest = self.client()
        person = self.demo(guest)["user"]["id"]
        code = self.ok(self.c.post("/api/invite", json={"role": "viewer"}))[
            "inviteCode"
        ]
        shared = self.ok(guest.post("/api/join", json={"code": code}))
        self.assertNotIn("revision", shared["subscription"])
        m = self.ok(
            guest.post(
                "/api/nora",
                json={"childId": base["children"][0]["id"], "question": "Play?"},
            )
        )["messages"][0]
        route = "/api/messages/" + m["id"]
        self.assertEqual(404, self.c.patch(route, json={"saved": True}).status_code)
        grant = next(
            g
            for g in self.ok(self.c.get("/api/state"))["family"]["members"]
            if g["id"] == person
        )
        self.ok(
            self.c.delete("/api/members/" + person + "?revision=" + grant["revision"])
        )
        self.assertEqual(
            404,
            guest.patch(
                route, json={"saved": True, "revision": m["revision"]}
            ).status_code,
        )

    def test_nora_private_history_feedback_and_delete(self):
        s = self.demo()
        q = {
            "childId": s["children"][0]["id"],
            "question": "Baby cannot breathe",
            "allowRemote": True,
        }
        with patch(
            "server.nora._post", side_effect=AssertionError("No external request")
        ):
            m = self.ok(self.c.post("/api/nora", json=q))["messages"][0]
        self.assertEqual("urgent", m["answer"]["risk"])
        self.assertTrue(m["answer"]["sources"])
        route = "/api/messages/" + m["id"]
        s = self.ok(
            self.c.patch(
                route,
                json={"revision": m["revision"], "saved": True, "feedback": "flagged"},
            )
        )
        self.assertTrue(s["messages"][0]["saved"])
        overview = self.ok(self.c.get("/api/admin/overview", headers=self.headers))
        self.assertEqual("urgent", overview["issues"][0]["risk"])
        self.assertNotIn(q["question"], str(overview))
        self.ok(
            self.c.patch(
                "/api/admin/issues/" + m["id"],
                json={"status": "closed"},
                headers=self.headers,
            )
        )
        self.assertEqual(
            [],
            self.ok(
                self.c.delete(route, params={"revision": s["messages"][0]["revision"]})
            )["messages"],
        )

    def test_admin_controls_and_professional_review(self):
        c, h = self.c, self.headers
        s = self.demo()
        self.assertEqual(401, c.get("/api/admin/overview").status_code)
        self.assertEqual(200, c.get("/api/admin").status_code)
        self.assertEqual(200, c.get("/api/admin/console.js").status_code)
        admin_path = "/api/admin/accounts/" + s["user"]["id"]
        self.ok(
            c.patch(
                admin_path + "/plan",
                json={"revision": s["subscription"]["revision"], "plan": "Premium"},
                headers=h,
            )
        )
        self.assertEqual(
            "Premium", self.ok(c.get("/api/state"))["subscription"]["plan"]
        )
        self.ok(c.patch(admin_path, json={"enabled": False}, headers=h))
        self.assertEqual(401, c.get("/api/state").status_code)
        self.ok(
            c.patch("/api/admin/flags/demo_access", json={"enabled": False}, headers=h)
        )
        self.assertEqual(403, c.post("/api/demo").status_code)
        draft = {
            "title": "Sample source",
            "url": "https://example.invalid",
            "category": "Source",
            "audience": "Local test",
            "draft": "Test-only proposed wording",
        }
        s = self.ok(c.post("/api/admin/drafts", headers=h, json=draft))
        route = "/api/admin/drafts/" + s["reviews"][0]["id"]
        payload = {"status": "approved", "note": "Test environment"}
        self.assertEqual(403, c.patch(route, headers=h, json=payload).status_code)
        reviewer = uid()
        with patch.dict(
            os.environ,
            NURTORA_REVIEWER_TOKEN=reviewer,
            NURTORA_REVIEWER_NAME="Test reviewer",
        ):
            headers = h | {"x-reviewer-token": reviewer}
            reviewed = self.ok(c.patch(route, headers=headers, json=payload))
            self.assertEqual("approved", reviewed["history"][0]["status"])
            self.assertEqual(
                409, c.patch(route, headers=headers, json=payload).status_code
            )

    def test_budget_limits_catalogue_and_stale_writes_without_deleting_favourites(self):
        state = self.demo()
        avocado = next(r for r in state["recipes"] if r["id"] == "avocado")
        ref = {"recipe": "avocado", "recipeVersion": avocado["version"]}
        row = {
            "kind": "favorite",
            "childId": state["children"][0]["id"],
            "title": avocado["title"],
            "data": ref,
        }
        state = self.ok(self.c.post("/api/records", json=row))

        def change(state, budget):
            return self.ok(
                self.c.patch(
                    "/api/user",
                    json={
                        "revision": state["user"]["revision"],
                        "preferences": {"budget": budget},
                    },
                )
            )

        state = change(state, "Budget-friendly")
        self.assertEqual({"Lower"}, {r["costBand"] for r in state["recipes"]})
        self.assertTrue(
            any(r["kind"] == "favorite" and r["data"] == ref for r in state["records"])
        )
        for kind in ("favorite", "plan"):
            self.assertEqual(
                409, self.c.post("/api/records", json=row | {"kind": kind}).status_code
            )
        state = change(state, "Flexible")
        self.assertIn(avocado, state["recipes"])
        self.assertTrue(all(not r["published"] for r in state["recipes"]))
        for recipe in state["recipes"]:
            self.assertTrue(
                all(
                    recipe[key]
                    for key in ("texture", "choking", "ingredients", "method", "slots")
                )
            )
            self.assertIsInstance(recipe["allergens"], list)
            self.assertIn(recipe["costBand"], ("Lower", "Moderate", "Higher"))

    def test_family_recipe_age_and_slots_are_part_of_review(self):
        from .catalogue import LIBRARY, version

        recipes = self.demo()["recipes"]
        recipe = next(r for r in recipes if r["id"] == "poha")
        self.assertFalse(recipe["published"])
        with patch.dict(os.environ, NURTORA_RECIPE_MODE="published"):
            self.assertEqual(self.ok(self.c.get("/api/state"))["recipes"], [])
        result = self.ok(
            self.c.post(
                "/api/admin/recipes/poha/submit",
                json={"version": recipe["version"]},
                headers=self.headers,
            )
        )
        review = result["reviews"][0]
        self.assertEqual(review["audience"], recipe["audience"])
        self.assertIn("12 to 227 completed months", review["draft"])
        for key in ["texture", "choking", "costBand"]:
            self.assertIn(recipe[key], review["draft"])
        self.assertIn("Sunflower", review["draft"])
        self.assertIn("Breakfast", review["draft"])
        self.assertIn(recipe["caution"], review["draft"])
        for change in (
            {"minMonths": 13},
            {"slots": ["Dinner"]},
            {"costBand": "Higher"},
            {"allergens": []},
            {"choking": "changed"},
            {"texture": "changed"},
        ):
            self.assertNotEqual(version(LIBRARY["poha"] | change), recipe["version"])
        self.assertNotIn(
            "poha", [r["id"] for r in self.ok(self.c.get("/api/state"))["recipes"]]
        )

    def test_recipe_release_and_withdrawal_are_atomic(self):
        state = self.demo()
        item = state["recipes"][0]
        self.assertFalse(item["published"])
        ref = {"recipe": item["id"], "recipeVersion": item["version"]}
        record = {
            "kind": "feed",
            "title": item["title"],
            "childId": state["children"][0]["id"],
            "data": ref,
        }
        saved = self.ok(self.c.post("/api/records", json=record))
        feed = next(x for x in saved["records"] if x["data"].get("recipeVersion"))
        h = self.headers
        path = "/api/admin/recipes/" + item["id"] + "/submit"
        version = {"version": item["version"]}
        self.assertEqual(self.c.post(path, json=version).status_code, 401)
        pending = self.ok(self.c.post(path, json=version, headers=h))
        self.assertEqual(self.c.post(path, json=version, headers=h).status_code, 409)
        review = pending["reviews"][0]
        self.assertIn(item["method"], review["draft"])
        self.assertIn(item["caution"], review["draft"])
        self.assertEqual(item["source"][1], review["url"])
        review_url = "/api/admin/drafts/" + review["id"]
        release_url = "/api/admin/recipes/" + review["id"] + "/release"
        release = {"status": "published", "note": "Isolated workflow test"}
        approval = {"status": "approved", "note": "Simulated professional decision"}

        def catalogue():
            return self.ok(self.c.get("/api/state"))["recipes"]

        self.assertFalse(any(x["id"] == item["id"] for x in catalogue()))
        self.assertEqual(
            409, self.c.patch(release_url, headers=h, json=release).status_code
        )
        self.assertEqual(
            403, self.c.patch(review_url, headers=h, json=approval).status_code
        )
        self.ok(
            self.c.patch(
                "/api/admin/flags/sample_recipes", headers=h, json={"enabled": False}
            )
        )
        self.assertEqual([], catalogue())
        with patch.dict(
            os.environ,
            NURTORA_REVIEWER_TOKEN=self.admin,
            NURTORA_REVIEWER_NAME="Fixture",
        ):
            self.assertEqual(
                403,
                self.c.patch(
                    review_url,
                    headers=h | {"x-reviewer-token": self.admin},
                    json=approval,
                ).status_code,
            )
        secret = uid()
        with patch.dict(
            os.environ, NURTORA_REVIEWER_TOKEN=secret, NURTORA_REVIEWER_NAME="Fixture"
        ):
            self.ok(
                self.c.patch(
                    review_url, headers=h | {"x-reviewer-token": secret}, json=approval
                )
            )
        self.assertEqual([], catalogue())
        self.ok(self.c.patch(release_url, headers=h, json=release))
        released = catalogue()
        self.assertEqual([item["id"]], [r["id"] for r in released])
        self.assertTrue(released[0]["published"] and released[0]["reviewed"])
        self.assertNotIn("Fixture", str(released))
        self.assertNotIn("Simulated professional decision", str(released))
        self.assertNotIn("recipes", self.ok(self.c.get("/api/export")))
        self.assertEqual(
            409, self.c.patch(release_url, headers=h, json=release).status_code
        )
        self.assertEqual(
            409,
            self.c.post(
                "/api/records", json=record | {"data": ref | {"recipeVersion": "old"}}
            ).status_code,
        )
        removed = self.ok(
            self.c.patch(release_url, headers=h, json=release | {"status": "withdrawn"})
        )
        self.assertEqual(
            ["withdrawn", "published", "approved"],
            [e["status"] for e in removed["history"]],
        )
        self.assertEqual([], catalogue())
        self.assertEqual(
            409, self.c.patch(release_url, headers=h, json=release).status_code
        )
        self.ok(
            self.c.patch(
                "/api/admin/flags/sample_recipes", headers=h, json={"enabled": True}
            )
        )
        self.assertFalse(any(r["id"] == item["id"] for r in catalogue()))
        for kind in ["favorite", "plan", "feed"]:
            self.assertEqual(
                409,
                self.c.post("/api/records", json=record | {"kind": kind}).status_code,
            )
        edited = self.ok(
            self.c.patch(
                "/api/records/" + feed["id"],
                json={"revision": feed["revision"], "data": {"note": "Still editable"}},
            )
        )
        self.assertTrue(
            any(
                x["id"] == feed["id"] and x["data"]["recipe"] == item["id"]
                for x in edited["records"]
            )
        )

    def test_changed_recipe_and_editorial_decisions_cannot_be_released(self):
        from .catalogue import LIBRARY

        recipe = self.demo()["recipes"][0]
        h = self.headers
        path = "/api/admin/recipes/" + recipe["id"] + "/submit"
        submit = {"version": recipe["version"]}
        s = self.ok(self.c.post(path, headers=h, json=submit))
        review_id = s["reviews"][0]["id"]
        secret = uid()
        with (
            patch.dict(LIBRARY[recipe["id"]], minutes=46),
            patch.dict(
                os.environ,
                NURTORA_REVIEWER_TOKEN=secret,
                NURTORA_REVIEWER_NAME="Fixture",
            ),
        ):
            self.assertEqual(409, self.c.post(path, headers=h, json=submit).status_code)
            self.assertEqual(
                409,
                self.c.patch(
                    "/api/admin/drafts/" + review_id,
                    headers=h | {"x-reviewer-token": secret},
                    json={"status": "approved", "note": "Outdated version"},
                ).status_code,
            )
            changed = self.ok(self.c.get("/api/admin/overview", headers=h))["recipes"][
                0
            ]
            self.assertEqual("changed", changed["status"])
            new = self.ok(
                self.c.post(path, headers=h, json={"version": changed["version"]})
            )
            self.ok(
                self.c.patch(
                    "/api/admin/drafts/" + new["reviews"][0]["id"],
                    headers=h,
                    json={"status": "rejected", "note": "Test fixture only"},
                )
            )
        self.assertNotIn(
            recipe["id"],
            [r["id"] for r in self.ok(self.c.get("/api/state"))["recipes"]],
        )
        draft = {
            "category": "Recipe",
            "title": recipe["title"],
            "url": recipe["source"][1],
            "audience": "India",
            "draft": recipe["method"],
        }
        text = self.ok(self.c.post("/api/admin/drafts", headers=h, json=draft))[
            "reviews"
        ][0]
        self.assertEqual(
            404,
            self.c.patch(
                "/api/admin/recipes/" + text["id"] + "/release",
                headers=h,
                json={"status": "published", "note": "Wrong draft type"},
            ).status_code,
        )

    def test_published_only_environment_overrides_operator_flag(self):
        with patch.dict(os.environ, NURTORA_RECIPE_MODE="published"):
            self.assertEqual([], self.demo()["recipes"])
            self.assertEqual(
                403,
                self.c.patch(
                    "/api/admin/flags/sample_recipes",
                    headers=self.headers,
                    json={"enabled": True},
                ).status_code,
            )

    def test_csrf_content_type_host_limits_and_cookie_expiration(self):
        c = self.c
        self.assertEqual(
            403,
            c.post(
                "/api/demo", headers={"Origin": "https://example.invalid"}
            ).status_code,
        )
        self.assertEqual(
            403, c.get("/api/state", headers={"Host": "invalid.test"}).status_code
        )
        self.assertEqual(415, c.post("/api/demo", content="data").status_code)
        self.assertEqual(
            413, c.post("/api/demo", json={"large": "a" * 33000}).status_code
        )
        self.demo()
        self.assertEqual("no-store", c.get("/api/state").headers["cache-control"])
        token = c.cookies.get("nurtora_session")
        with session(self.path) as db:
            self.assertEqual(
                digest(token), db.execute("SELECT digest FROM sessions").fetchone()[0]
            )
            db.execute("UPDATE sessions SET expires=0")
        self.assertEqual(401, c.get("/api/state").status_code)
        for _ in range(8):
            self.assertEqual(
                400,
                c.post(
                    "/api/verify",
                    json={"email": "no@example.invalid", "code": "100000"},
                ).status_code,
            )
        self.assertEqual(
            429,
            c.post(
                "/api/verify", json={"email": "no@example.invalid", "code": "100000"}
            ).status_code,
        )


if __name__ == "__main__":
    unittest.main()
