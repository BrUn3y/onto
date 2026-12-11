import asyncio
import json
import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any
from unittest.mock import patch

from fastapi.testclient import TestClient

from app import create_app

try:
    from adk_brief import AdkBriefAgent
    from google.adk.models.base_llm import BaseLlm
    from google.adk.models.llm_response import LlmResponse
    from google.genai import types
except ModuleNotFoundError as error:
    if error.name not in {"google", "google.adk"}:
        raise
    AdkBriefAgent = None

BRIEF = {
    "scope": "Paneles solares residenciales con trámite de CFE.",
    "location": "Zapopan",
    "timing": "Fecha flexible",
    "budget": "Por definir",
}
TURNS = {"turns": [{"role": "user", "text": "Quiero instalar paneles solares."}]}
PAGES = "https://onto.example"
DEMO_CODE = "d" * 43  # test fixture, not a deployed credential


@unittest.skipIf(AdkBriefAgent is None, "requires the optional agent extra")
class AdkWorkflowTest(unittest.TestCase):
    def setUp(self):
        self.db = Path(self.enterContext(TemporaryDirectory())) / "agent.sqlite3"

    def start(self, *parts, hosted=False):
        class StubGemini(BaseLlm):
            responses: list[Any]
            requests: list[Any] = []

            async def generate_content_async(self, llm_request, stream=False):
                self.requests.append(llm_request)
                part = self.responses.pop(0)
                if isinstance(part, Exception):
                    raise part
                yield LlmResponse(content=types.Content(role="model", parts=[part]))

        model = StubGemini(model="stub", responses=list(parts))
        options = {"pages_origin": PAGES, "demo_key": DEMO_CODE} if hosted else {}
        client = self.enterContext(TestClient(create_app(self.db, agent=AdkBriefAgent(model, hosted=hosted), **options)))
        return client, model

    def stored_projects(self):
        with sqlite3.connect(self.db) as db:
            return db.execute("SELECT COUNT(*) FROM projects").fetchone()[0]

    def test_real_adk_runner_drafts_and_persists_only_via_approved_tool(self):
        follow_up = {"message": "¿En qué municipio?", **dict.fromkeys(BRIEF)}
        ready = {"message": "Revisa el borrador.", **BRIEF}
        client, model = self.start(
            types.Part.from_text(text=json.dumps(follow_up)),
            types.Part.from_text(text=json.dumps(ready)),
            types.Part.from_function_call(name="save_confirmed_brief", args={}),
        )
        self.assertEqual(client.get("/api/capabilities").json(), {"gemini": True})
        self.assertEqual(client.post("/api/agent/draft", json=TURNS).json(), {"message": follow_up["message"], "brief": None})
        reply = client.post("/api/agent/draft", json={"turns": [
            *TURNS["turns"], {"role": "assistant", "text": follow_up["message"]},
            {"role": "user", "text": "Zapopan. Plazo flexible, presupuesto por definir, con CFE."},
        ]})
        self.assertEqual(reply.json(), {"message": ready["message"], "brief": BRIEF})
        self.assertEqual(self.stored_projects(), 0)
        self.assertFalse(model.requests[0].tools_dict)
        self.assertFalse(model.requests[1].tools_dict)

        edited = {**BRIEF, "budget": "Hasta $85,000 MXN"}
        for invalid in ({"brief": edited}, {"approved": False, "brief": edited}, {"approved": "true", "brief": edited}):
            self.assertEqual(client.post("/api/agent/projects", json=invalid).status_code, 422)
        self.assertEqual(len(model.requests), 2)
        confirmed = client.post("/api/agent/projects", json={"approved": True, "brief": edited})
        self.assertEqual(confirmed.status_code, 201, confirmed.text)
        project = confirmed.json()
        self.assertEqual(project["project"]["brief"], edited)
        self.assertEqual(self.stored_projects(), 1)
        self.assertEqual(set(model.requests[2].tools_dict), {"save_confirmed_brief"})
        self.assertNotIn("85,000", str(model.requests[2].contents))
        self.assertNotIn(project["projectKey"], str(model.requests[2].contents))
        restored = client.get("/api/project", headers={"Authorization": f'Bearer {project["projectKey"]}'})
        self.assertEqual(restored.json(), project["project"])

    def test_private_hosted_adk_requires_a_code_but_the_provider_only_needs_its_invite(self):
        client, model = self.start(
            types.Part.from_text(text=json.dumps({"message": "Revisa el borrador.", **BRIEF})),
            types.Part.from_function_call(name="save_confirmed_brief", args={}),
            hosted=True,
        )
        draft = "/api/agent/draft"
        save = "/api/agent/projects"
        for headers in ({"Origin": PAGES}, {"Origin": PAGES, "X-Onto-Demo-Key": "x" * 43}):
            self.assertEqual(client.get("/api/capabilities", headers=headers).status_code, 401)
            self.assertEqual(client.post(draft, json=TURNS, headers=headers).status_code, 401)
            self.assertEqual(client.post(save, json={"approved": True, "brief": BRIEF}, headers=headers).status_code, 401)
        self.assertEqual(len(model.requests), 0)
        with sqlite3.connect(self.db) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM hosted_agent_calls").fetchone()[0], 0)
        headers = {"Origin": PAGES, "X-Onto-Demo-Key": DEMO_CODE}
        capabilities = client.get("/api/capabilities", headers=headers)
        self.assertEqual(capabilities.json(), {"gemini": True})
        self.assertEqual(capabilities.headers["access-control-allow-origin"], PAGES)
        self.assertEqual(client.post(draft, json=TURNS, headers=headers).json()["brief"], BRIEF)
        self.assertLessEqual(model.requests[0].config.max_output_tokens, 4096)
        self.assertEqual(self.stored_projects(), 0)
        edited = {**BRIEF, "budget": "Hasta $82,000 MXN"}
        confirmed = client.post(save, json={"approved": True, "brief": edited}, headers=headers)
        self.assertEqual(confirmed.status_code, 201, confirmed.text)
        saved = confirmed.json()
        self.assertEqual(saved["project"]["brief"], edited)
        self.assertLessEqual(model.requests[1].config.max_output_tokens, 1024)
        self.assertNotIn("82,000", str(model.requests[1].contents))
        owner = {"Authorization": f'Bearer {saved["projectKey"]}', "Origin": PAGES}
        invited = client.post("/api/project/invitations/solar-loma", headers=owner)
        self.assertEqual(invited.status_code, 200)
        invitation = invited.json()["providers"][0]["inviteToken"]
        provider = {"Authorization": f"Bearer {invitation}", "Origin": PAGES}
        self.assertEqual(client.get("/api/invitation", headers=provider).json(),
                         {"providerName": "Solar Loma", "status": "pending"})
        self.assertEqual(client.post("/api/invitation/accept", headers=provider).json()["status"], "accepted")
        quote = {"totalMxn": 72000, "weeks": 5, "warranty": "Dos años", "includesCfe": False,
                 "exclusions": "No incluye el trámite con CFE."}
        self.assertEqual(client.post("/api/invitation/quote", json=quote, headers=provider).json()["status"], "quoted")
        self.assertEqual(client.get("/api/project", headers=owner).json()["providers"][0]["quote"], quote)
        with TestClient(create_app(self.db, pages_origin=PAGES, public_demo=True)) as public:
            headers = {"Origin": PAGES}
            self.assertEqual(public.get("/api/capabilities", headers=headers).json(), {"gemini": False, "publicDemo": True})
            self.assertEqual(public.post(draft, json=TURNS, headers=headers).status_code, 503)
            self.assertEqual(public.get("/api/project", headers=owner).status_code, 404)
            self.assertEqual(public.get("/api/invitation", headers=provider).status_code, 404)
        self.assertEqual(len(model.requests), 2)

    def test_no_tool_call_means_no_write_even_if_the_model_claims_success(self):
        client, _ = self.start(types.Part.from_text(text="Ya guardé tu proyecto."))
        failed = client.post("/api/agent/projects", json={"approved": True, "brief": BRIEF})
        self.assertEqual(failed.status_code, 502)
        self.assertEqual(self.stored_projects(), 0)

    def test_model_failure_does_not_expose_upstream_diagnostics(self):
        client, _ = self.start(RuntimeError("private upstream diagnostic"))
        with self.assertLogs(level="WARNING"):
            failed = client.post("/api/agent/draft", json=TURNS)
        self.assertEqual(failed.status_code, 502)
        self.assertNotIn("private upstream diagnostic", failed.text)
        self.assertEqual(self.stored_projects(), 0)

    def test_timeout_rolls_back_any_write_before_a_successful_save_response(self):
        class StalledAgent:
            async def draft(self, request):
                raise AssertionError("not a draft request")

            async def save(self, persist_approved_brief):
                persist_approved_brief()
                await asyncio.sleep(60)

        app = create_app(self.db, agent=StalledAgent())
        with patch("app.AGENT_DEADLINE", 0.05), TestClient(app) as client:
            response = client.post("/api/agent/projects", json={"approved": True, "brief": BRIEF})
        self.assertEqual(response.status_code, 504)
        self.assertEqual(self.stored_projects(), 0)

    def test_malformed_turns_and_out_of_area_briefs_are_rejected_before_model_calls(self):
        client, model = self.start()
        invalid = client.post("/api/agent/draft", json={"turns": [{"role": "assistant", "text": "hola"}]})
        self.assertEqual(invalid.status_code, 422)
        unsupported = client.post("/api/agent/projects", json={"approved": True, "brief": {**BRIEF, "location": "Monterrey"}})
        self.assertEqual(unsupported.status_code, 422)
        self.assertFalse(model.requests)


class AgentDisabledTest(unittest.TestCase):
    def test_opt_out_keeps_manual_mode_and_never_calls_a_model(self):
        db = Path(self.enterContext(TemporaryDirectory())) / "manual.sqlite3"
        with TestClient(create_app(db)) as client:
            self.assertEqual(client.get("/api/capabilities").json(), {"gemini": False})
            self.assertEqual(client.post("/api/agent/draft", json=TURNS).status_code, 503)
            self.assertEqual(client.post("/api/agent/projects", json={"approved": True, "brief": BRIEF}).status_code, 503)
            self.assertEqual(client.post("/api/projects", json=BRIEF).status_code, 201)
