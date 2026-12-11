import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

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


if __name__ == "__main__":
    unittest.main()
