"""Budgets for authenticated, hosted model calls (one worker per deployment)."""

import asyncio
import math
import sqlite3
import time
from collections.abc import Callable
from contextlib import asynccontextmanager, closing

from fastapi import HTTPException

DRAFTS_PER_MINUTE = 12
CALLS_PER_HOUR = 30
CONCURRENT_CALLS = 2
SCHEMA = """
CREATE TABLE IF NOT EXISTS hosted_agent_calls (
    admitted_at REAL NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('draft', 'save'))
);
CREATE INDEX IF NOT EXISTS hosted_agent_calls_age ON hosted_agent_calls(admitted_at);
"""


class HostedAgentBudget:
    def __init__(self, connect: Callable[[], sqlite3.Connection]):
        self.connect = connect
        self.active = 0

    @asynccontextmanager
    async def admit(self, kind: str):
        if self.active >= CONCURRENT_CALLS:
            raise HTTPException(429, "Gemini está ocupado. Intenta de nuevo en unos segundos.", headers={"Retry-After": "5"})
        self.active += 1
        try:
            try:
                retry_after = await asyncio.to_thread(self.reserve, kind)
            except sqlite3.Error:
                # Fail closed rather than call the model when SQLite cannot record the admission.
                raise HTTPException(503, "Gemini no está disponible en este momento.") from None
            if retry_after:
                raise HTTPException(429, "La demo alcanzó su límite de solicitudes a Gemini. Intenta más tarde.",
                                    headers={"Retry-After": str(retry_after)})
            yield
        finally:
            self.active -= 1

    def reserve(self, kind: str) -> int:
        with closing(self.connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            now = time.time()
            db.execute("DELETE FROM hosted_agent_calls WHERE admitted_at <= ?", (now - 3600,))
            count, first = db.execute("SELECT COUNT(*), MIN(admitted_at) FROM hosted_agent_calls").fetchone()
            if count >= CALLS_PER_HOUR:
                return max(1, math.ceil(first + 3600 - now))
            if kind == "draft":
                count, first = db.execute(
                    "SELECT COUNT(*), MIN(admitted_at) FROM hosted_agent_calls WHERE kind = 'draft' AND admitted_at > ?",
                    (now - 60,),
                ).fetchone()
                if count >= DRAFTS_PER_MINUTE:
                    return max(1, math.ceil(first + 60 - now))
            db.execute("INSERT INTO hosted_agent_calls VALUES (?, ?)", (now, kind))
            return 0
