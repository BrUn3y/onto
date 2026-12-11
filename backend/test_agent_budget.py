import asyncio
import unittest
from contextlib import AsyncExitStack
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient

from agent_budget import CONCURRENT_CALLS, HostedAgentBudget
from app import connect, create_app
from briefs import DraftReply

ORIGIN = "https://onto.example"
CODE = "d" * 43  # test fixture, not a deployed credential
REQUEST = {"turns": [{"role": "user", "text": "Paneles solares en Zapopan."}]}
APPROVED = {"approved": True, "brief": {
    "scope": "Paneles solares", "location": "Zapopan", "timing": "En un mes", "budget": "Por definir",
}}


class StubAgent:
    drafts = 0
    saves = 0

    async def draft(self, request):
        self.drafts += 1
        return DraftReply(message="¿Para cuándo?", brief=None)

    async def save(self, persist):
        self.saves += 1
        return persist()


class HostedQuotaTests(unittest.TestCase):
    def test_sliding_windows_cover_drafts_and_saves_and_survive_restart(self):
        temp = Path(self.enterContext(TemporaryDirectory())) / "private.sqlite3"
        headers = {"X-Onto-Demo-Key": CODE}
        agent = StubAgent()
        draft = "/api/agent/draft"
        save = "/api/agent/projects"

        def app():
            return create_app(temp, agent=agent, pages_origin=ORIGIN, demo_key=CODE)

        with patch("agent_budget.DRAFTS_PER_MINUTE", 2), patch("agent_budget.CALLS_PER_HOUR", 4), \
                patch("agent_budget.time.time") as clock:
            clock.return_value = 1000
            with TestClient(app()) as client:
                self.assertEqual(client.post(draft, json=REQUEST, headers=headers).status_code, 200)
                self.assertEqual(client.post(draft, json=REQUEST, headers=headers).status_code, 200)
                limited = client.post(draft, json=REQUEST, headers=headers)
                self.assertEqual(limited.status_code, 429)
                self.assertEqual(limited.headers["Retry-After"], "60")
                self.assertEqual(client.post(save, json=APPROVED, headers=headers).status_code, 201)
            clock.return_value = 1061
            with TestClient(app()) as client:
                self.assertEqual(client.post(draft, json=REQUEST, headers=headers).status_code, 200)
                for path, body in ((draft, REQUEST), (save, APPROVED)):
                    limited = client.post(path, json=body, headers=headers)
                    self.assertEqual(limited.status_code, 429)
                    self.assertEqual(limited.headers["Retry-After"], "3539")
                self.assertEqual((agent.drafts, agent.saves), (3, 1))
                clock.return_value = 4601
                self.assertEqual(client.post(save, json=APPROVED, headers=headers).status_code, 201)


class HostedConcurrencyTests(unittest.IsolatedAsyncioTestCase):
    async def test_concurrency_fails_fast_and_releases_on_cancellation(self):
        path = Path(self.enterContext(TemporaryDirectory())) / "private.sqlite3"
        app = create_app(path, agent=StubAgent(), pages_origin=ORIGIN, demo_key=CODE)
        budget = HostedAgentBudget(lambda: connect(path))
        async with app.router.lifespan_context(app), AsyncExitStack() as slots:
            ready = asyncio.Event()

            async def hold_slot():
                async with budget.admit("draft"):
                    ready.set()
                    await asyncio.Future()

            task = asyncio.create_task(hold_slot())
            try:
                await asyncio.wait_for(ready.wait(), 5)
                for _ in range(CONCURRENT_CALLS - 1):
                    await slots.enter_async_context(budget.admit("save"))
                with self.assertRaises(HTTPException) as caught:
                    async with budget.admit("draft"):
                        self.fail("More calls than available slots were admitted")
                self.assertEqual(caught.exception.status_code, 429)
                self.assertEqual(caught.exception.headers, {"Retry-After": "5"})
            finally:
                task.cancel()
                with self.assertRaises(asyncio.CancelledError):
                    await task
            async with budget.admit("draft"):
                self.assertEqual(budget.active, CONCURRENT_CALLS)
        self.assertEqual(budget.active, 0)
