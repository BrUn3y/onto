import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient

from app import create_app

BRIEF = {
    "scope": "Paneles solares; nota privada del cliente",
    "location": "Zapopan, Jalisco",
    "timing": "En un mes",
    "budget": "Hasta $85,000 MXN",
}
QUOTE = {
    "totalMxn": 72000,
    "weeks": 5,
    "warranty": "2 años",
    "includesCfe": False,
    "exclusions": "No incluye trámite con CFE.",
}
PROJECT = "/api/project"
INVITATION = "/api/invitation"


def bearer(key):
    return {"Authorization": f"Bearer {key}"}


class LocalWorkflowTest(unittest.TestCase):
    def setUp(self):
        folder = self.enterContext(TemporaryDirectory())
        self.db = Path(folder) / "test.sqlite3"
        self.client = self.enterContext(TestClient(create_app(self.db)))

    def project(self):
        result = self.client.post("/api/projects", json=BRIEF)
        self.assertEqual(result.status_code, 201)
        data = result.json()
        self.assertEqual(data["project"]["brief"], BRIEF)
        self.assertTrue(all(row["status"] == "uninvited" for row in data["project"]["providers"]))
        return bearer(data["projectKey"])

    def invite(self, customer, provider="solar-loma"):
        result = self.client.post(f"{PROJECT}/invitations/{provider}", headers=customer)
        self.assertEqual(result.status_code, 200)
        return next(row["inviteToken"] for row in result.json()["providers"] if row["id"] == provider)

    def test_two_quotes_survive_new_client_and_server_instance(self):
        customer = self.project()
        with TestClient(create_app(self.db)) as separate_window:
            for name, quote in (("solar-loma", QUOTE), ("voltio-verde", {**QUOTE, "totalMxn": 79000, "includesCfe": True})):
                provider = bearer(self.invite(customer, name))
                self.assertEqual(separate_window.post(f"{INVITATION}/accept", headers=provider).json()["status"], "accepted")
                self.assertEqual(separate_window.post(f"{INVITATION}/quote", headers=provider, json=quote).json()["status"], "quoted")
        with TestClient(create_app(self.db)) as restarted:
            result = restarted.get(PROJECT, headers=customer)
            self.assertEqual(result.headers["cache-control"], "no-store")
            project = result.json()
            self.assertEqual(project["brief"], BRIEF)
            self.assertEqual([row["status"] for row in project["providers"]], ["quoted", "quoted", "uninvited"])
            self.assertEqual(project["providers"][0]["quote"], QUOTE)
            self.assertTrue(project["providers"][1]["quote"]["includesCfe"])

    def test_invitation_does_not_disclose_project_or_grant_owner_access(self):
        customer = self.project()
        token = self.invite(customer)
        self.assertEqual(token, self.invite(customer))
        provider = bearer(token)
        self.assertEqual(self.client.get(INVITATION, headers=provider).json(), {"providerName": "Solar Loma", "status": "pending"})
        self.assertEqual(self.client.get(PROJECT, headers=provider).status_code, 404)
        self.assertEqual(self.client.get(PROJECT).status_code, 401)
        self.assertEqual(self.client.get(INVITATION, headers=customer).status_code, 404)
        self.assertEqual(self.client.post(f"{PROJECT}/invitations/solar-loma", headers=provider).status_code, 404)
        other_customer = self.project()
        self.assertNotEqual(token, self.invite(other_customer))

    def test_requires_acceptance_and_rejects_invalid_or_duplicate_quotes(self):
        customer = self.project()
        provider = bearer(self.invite(customer))
        send = f"{INVITATION}/quote"
        self.assertEqual(self.client.post(send, headers=provider, json=QUOTE).status_code, 409)
        self.assertEqual(self.client.post(f"{INVITATION}/accept", headers=provider).status_code, 200)
        self.assertEqual(self.client.post(send, headers=provider, json={**QUOTE, "weeks": 0}).status_code, 422)
        self.assertEqual(self.client.post(send, headers=provider, json=QUOTE).status_code, 200)
        self.assertEqual(self.client.post(send, headers=provider, json={**QUOTE, "totalMxn": 1}).status_code, 409)
        self.assertEqual(self.client.get(PROJECT, headers=customer).json()["providers"][0]["quote"], QUOTE)

    def test_declined_and_expired_invitations_cannot_accept_or_quote(self):
        customer = self.project()
        declined = bearer(self.invite(customer))
        expired_token = self.invite(customer, "voltio-verde")
        expired = bearer(expired_token)
        with sqlite3.connect(self.db) as db:
            db.execute("UPDATE invitations SET expires_at = 0 WHERE token = ?", (expired_token,))
        self.assertEqual(self.client.post(f"{INVITATION}/decline", headers=declined).status_code, 200)
        self.assertEqual(self.client.post(f"{INVITATION}/accept", headers=declined).status_code, 409)
        self.assertEqual(self.client.post(f"{INVITATION}/quote", headers=declined, json=QUOTE).status_code, 409)
        self.assertEqual(self.client.get(INVITATION, headers=expired).status_code, 410)
        self.assertEqual(self.client.post(f"{INVITATION}/accept", headers=expired).status_code, 410)
        self.assertEqual(self.client.post(f"{INVITATION}/quote", headers=expired, json=QUOTE).status_code, 410)
        providers = self.client.get(PROJECT, headers=customer).json()["providers"]
        self.assertEqual([row["status"] for row in providers], ["declined", "expired", "uninvited"])
        self.assertIsNone(providers[1]["inviteToken"])

    def test_limits_projects_and_invitations_to_demo_catalog(self):
        result = self.client.post("/api/projects", json={**BRIEF, "location": "Monterrey"})
        self.assertEqual(result.status_code, 422)
        result = self.client.post(f"{PROJECT}/invitations/real-business", headers=self.project())
        self.assertEqual(result.status_code, 404)


class HostedWorkflowTest(unittest.TestCase):
    origin = "https://brun3y.github.io"
    demo_key = "test_only_" + "x" * 43

    def setUp(self):
        folder = self.enterContext(TemporaryDirectory())
        self.client = self.enterContext(TestClient(create_app(
            Path(folder) / "hosted.sqlite3", pages_origin=self.origin, demo_key=self.demo_key,
        )))

    def test_health_public_but_docs_and_project_creation_not_public(self):
        self.assertEqual(self.client.get("/healthz").json(), {"status": "ok"})
        self.assertEqual(self.client.get("/docs").status_code, 404)
        self.assertEqual(self.client.get("/openapi.json").status_code, 404)
        self.assertEqual(self.client.get("/api/capabilities").status_code, 401)
        self.assertEqual(self.client.post("/api/projects", json=BRIEF).status_code, 401)
        self.assertEqual(self.client.post("/api/agent/draft", json={"turns": [
            {"role": "user", "text": "Paneles solares en Zapopan"},
        ]}).status_code, 401)
        self.assertEqual(self.client.post("/api/agent/projects", json={"approved": True, "brief": BRIEF}).status_code, 401)

    def test_cors_allows_only_the_pages_origin_and_required_headers(self):
        headers = {
            "Origin": self.origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization, content-type, x-onto-demo-key",
        }
        preflight = self.client.options("/api/projects", headers=headers)
        self.assertEqual(preflight.status_code, 200)
        self.assertEqual(preflight.headers["access-control-allow-origin"], self.origin)
        self.assertNotIn("access-control-allow-credentials", preflight.headers)
        blocked = self.client.options("/api/projects", headers={**headers, "Origin": "https://elsewhere.example"})
        self.assertEqual(blocked.status_code, 400)
        self.assertNotIn("access-control-allow-origin", blocked.headers)
        wrong_code = self.client.get("/api/capabilities", headers={"Origin": self.origin, "X-Onto-Demo-Key": "wrong"})
        self.assertEqual(wrong_code.status_code, 401)
        self.assertEqual(wrong_code.headers["access-control-allow-origin"], self.origin)

    def test_owner_and_provider_can_use_existing_tokens_without_the_demo_code(self):
        headers = {"Origin": self.origin, "X-Onto-Demo-Key": self.demo_key}
        self.assertEqual(self.client.get("/api/capabilities", headers=headers).json(), {"gemini": False})
        saved = self.client.post("/api/projects", json=BRIEF, headers=headers)
        self.assertEqual(saved.status_code, 201)
        owner = bearer(saved.json()["projectKey"])
        invite = self.client.post(f"{PROJECT}/invitations/solar-loma", headers=owner)
        self.assertEqual(invite.status_code, 200)
        provider = bearer(invite.json()["providers"][0]["inviteToken"])
        self.assertEqual(self.client.get(INVITATION, headers=provider).json(), {"providerName": "Solar Loma", "status": "pending"})
        self.assertEqual(self.client.post(f"{INVITATION}/accept", headers=provider).status_code, 200)
        self.assertEqual(self.client.post(f"{INVITATION}/quote", json=QUOTE, headers=provider).status_code, 200)
        self.assertEqual(self.client.get(PROJECT, headers=owner).json()["providers"][0]["quote"], QUOTE)

    def test_rejects_incomplete_or_invalid_hosted_configuration(self):
        for origin, key in (("", self.demo_key), (self.origin, ""), (self.origin, "short"),
                            (self.origin + "/onto/", self.demo_key), ("http://example.org", self.demo_key)):
            with self.subTest(origin=origin), self.assertRaises(ValueError):
                create_app(Path("unused.sqlite3"), pages_origin=origin, demo_key=key)


class PublicWorkflowTest(unittest.TestCase):
    origin = "https://brun3y.github.io"

    def setUp(self):
        folder = self.enterContext(TemporaryDirectory())
        self.private_db = Path(folder) / "demo.sqlite3"
        self.public_db = Path(folder) / "demo-public.sqlite3"
        self.client = self.enterContext(TestClient(create_app(
            self.private_db, pages_origin=self.origin, public_demo=True,
        ), headers={"Origin": self.origin}))

    def project(self):
        response = self.client.post("/api/projects", json=BRIEF)
        self.assertEqual(response.status_code, 201)
        return bearer(response.json()["projectKey"])

    def invite(self, owner):
        response = self.client.post(f"{PROJECT}/invitations/solar-loma", headers=owner)
        self.assertEqual(response.status_code, 200)
        return bearer(response.json()["providers"][0]["inviteToken"])

    def test_code_free_workflow_preserves_owner_and_provider_permissions(self):
        self.assertTrue(self.public_db.is_file())
        self.assertFalse(self.private_db.exists())
        self.assertEqual(self.client.get("/healthz").json(), {"status": "ok"})
        self.assertEqual(self.client.get("/api/capabilities").json(), {"gemini": False, "publicDemo": True})
        self.assertEqual(self.client.post("/api/agent/projects", json={"approved": True, "brief": BRIEF}).status_code, 503)
        self.assertEqual(self.client.get("/api/capabilities", headers={"Origin": "https://elsewhere.example"}).status_code, 403)
        self.assertEqual(self.client.get(PROJECT).status_code, 401)
        owner = self.project()
        provider = self.invite(owner)
        self.assertEqual(self.client.get(PROJECT, headers=provider).status_code, 404)
        self.assertEqual(self.client.get(INVITATION, headers=provider).json(), {"providerName": "Solar Loma", "status": "pending"})
        self.assertEqual(self.client.post(f"{INVITATION}/accept", headers=provider).status_code, 200)
        self.assertEqual(self.client.post(f"{INVITATION}/quote", headers=provider, json=QUOTE).status_code, 200)
        self.assertEqual(self.client.get(PROJECT, headers=owner).json()["providers"][0]["quote"], QUOTE)

    def test_expiry_and_cleanup(self):
        with patch("app.time") as clock:
            clock.time.return_value = 1_800_000_000
            owner = self.project()
            clock.time.return_value += 23 * 3600
            provider = self.invite(owner)
            self.assertEqual(self.client.get(INVITATION, headers=provider).status_code, 200)
            clock.time.return_value += 3600
            self.assertEqual(self.client.get(PROJECT, headers=owner).status_code, 404)
            self.assertEqual(self.client.get(INVITATION, headers=provider).status_code, 410)
            self.project()
            with sqlite3.connect(self.public_db) as db:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM projects").fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM invitations").fetchone()[0], 0)

    def test_caps_new_projects_without_affecting_existing_projects(self):
        with patch("app.PUBLIC_PROJECTS_PER_MINUTE", 1):
            owner = self.project()
            response = self.client.post("/api/projects", json=BRIEF)
            self.assertEqual(response.status_code, 429)
            self.assertEqual(response.headers["retry-after"], "60")
            self.assertEqual(self.client.get(PROJECT, headers=owner).status_code, 200)
        with patch("app.PUBLIC_PROJECT_LIMIT", 1):
            self.assertEqual(self.client.post("/api/projects", json=BRIEF).status_code, 429)

    def test_public_mode_rejects_agent_and_missing_origin(self):
        with self.assertRaises(ValueError):
            create_app(self.private_db, public_demo=True)
        with self.assertRaises(ValueError):
            create_app(self.private_db, agent=object(), public_demo=True, pages_origin=self.origin)


if __name__ == "__main__":
    unittest.main()
