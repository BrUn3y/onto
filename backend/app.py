import asyncio
import hashlib
import json
import logging
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from agent_budget import HostedAgentBudget, SCHEMA as AGENT_BUDGET_SCHEMA
from briefs import ApprovedBrief, Brief, BriefAgent, DraftReply, DraftRequest

logger = logging.getLogger(__name__)
AGENT_DEADLINE = 35

CATALOG = {
    "solar-loma": "Solar Loma",
    "voltio-verde": "Voltio Verde",
    "estudio-casa-solar": "Estudio Casa Solar",
}
INVITE_LIFETIME = 7 * 24 * 60 * 60
PUBLIC_LIFETIME = 24 * 60 * 60
PUBLIC_PROJECT_LIMIT = 500
PUBLIC_PROJECTS_PER_MINUTE = 30
DEFAULT_DB = Path(__file__).resolve().parent / "onto.sqlite3"
SCHEMA = """
CREATE TABLE IF NOT EXISTS projects (
    owner_hash TEXT PRIMARY KEY,
    brief TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS invitations (
    token TEXT PRIMARY KEY,
    owner_hash TEXT NOT NULL REFERENCES projects(owner_hash),
    provider_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'quoted')),
    expires_at INTEGER NOT NULL,
    quote TEXT,
    UNIQUE (owner_hash, provider_id)
);
"""
PUBLIC_SCHEMA = """
CREATE TABLE IF NOT EXISTS demo_projects (
    owner_hash TEXT PRIMARY KEY REFERENCES projects(owner_hash) ON DELETE CASCADE,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS demo_projects_created_at ON demo_projects(created_at);
"""

class Quote(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    totalMxn: Annotated[int, Field(gt=0, le=10_000_000)]
    weeks: Annotated[int, Field(gt=0, le=104)]
    warranty: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    includesCfe: bool
    exclusions: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=480)]


def connect(path: Path):
    # FastAPI may run dependency setup, the route, and cleanup on different worker threads.
    db = sqlite3.connect(path, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def database(request: Request):
    db = connect(request.app.state.db_path)
    try:
        with db:
            yield db
    finally:
        db.close()


Db = Annotated[sqlite3.Connection, Depends(database, scope="function")]


def bearer(authorization: Annotated[str | None, Header()] = None):
    if not authorization or not re.fullmatch(r"Bearer [A-Za-z0-9_-]{43}", authorization):
        raise HTTPException(401, "Falta un enlace o acceso válido para continuar.")
    return authorization.removeprefix("Bearer ")


Token = Annotated[str, Depends(bearer)]


def owner_hash(key: str) -> str:
    return hashlib.sha256(key.encode("ascii")).hexdigest()


def project_snapshot(db: sqlite3.Connection, hashed_key: str):
    project = db.execute("SELECT brief FROM projects WHERE owner_hash = ?", (hashed_key,)).fetchone()
    if project is None:
        raise HTTPException(404, "No se encontró el proyecto guardado.")
    invitations = {
        row["provider_id"]: row for row in db.execute(
            "SELECT * FROM invitations WHERE owner_hash = ?", (hashed_key,)
        )
    }
    providers = []
    now = time.time()
    for provider_id, name in CATALOG.items():
        invite = invitations.get(provider_id)
        status = invite["status"] if invite else "uninvited"
        if invite and status in ("pending", "accepted") and invite["expires_at"] <= now:
            status = "expired"
        providers.append({
            "id": provider_id,
            "name": name,
            "status": status,
            "inviteToken": invite["token"] if invite and status in ("pending", "accepted") else None,
            "quote": json.loads(invite["quote"]) if invite and invite["quote"] else None,
        })
    return {"brief": json.loads(project["brief"]), "providers": providers}


def find_invitation(db: sqlite3.Connection, token: str):
    invite = db.execute("SELECT * FROM invitations WHERE token = ?", (token,)).fetchone()
    if invite is None:
        raise HTTPException(404, "No encontramos esta invitación.")
    if invite["expires_at"] <= time.time():
        raise HTTPException(410, "Esta invitación venció.")
    return invite


def invitation_view(invite: sqlite3.Row):
    # Deliberately separate from the customer's snapshot: no project content or owner key.
    return {"providerName": CATALOG[invite["provider_id"]], "status": invite["status"]}


def check_service_area(brief: Brief):
    if not re.search(r"\b(?:solar(?:es)?|fotovoltaic[oa]s?|photovoltaic)\b", brief.scope, re.I | re.A) or not re.search(
        r"\b(?:zapopan|guadalajara)\b", brief.location, re.I | re.A
    ):
        raise HTTPException(422, "La demo solo cubre instalaciones solares en Guadalajara y Zapopan.")


def purge_public_projects(db: sqlite3.Connection, now: int):
    expired = (now - PUBLIC_LIFETIME,)
    db.execute("DELETE FROM invitations WHERE owner_hash IN (SELECT owner_hash FROM demo_projects WHERE created_at <= ?)", expired)
    db.execute("DELETE FROM projects WHERE owner_hash IN (SELECT owner_hash FROM demo_projects WHERE created_at <= ?)", expired)


def public_project_expiry(db: sqlite3.Connection, hashed_key: str):
    row = db.execute("SELECT created_at FROM demo_projects WHERE owner_hash = ?", (hashed_key,)).fetchone()
    if row is None or (expiry := row["created_at"] + PUBLIC_LIFETIME) <= time.time():
        raise HTTPException(404, "No se encontró el proyecto de demo o ya venció.")
    return expiry


def store_project(brief: Brief, db: sqlite3.Connection, *, public_demo: bool = False):
    if public_demo:
        db.execute("BEGIN IMMEDIATE")
        now = int(time.time())
        purge_public_projects(db, now)
        if db.execute("SELECT COUNT(*) FROM demo_projects WHERE created_at > ?", (now - 60,)).fetchone()[0] >= PUBLIC_PROJECTS_PER_MINUTE:
            raise HTTPException(429, "La demo está recibiendo muchos proyectos. Intenta de nuevo en un minuto.", headers={"Retry-After": "60"})
        if db.execute("SELECT COUNT(*) FROM demo_projects").fetchone()[0] >= PUBLIC_PROJECT_LIMIT:
            raise HTTPException(429, "La demo alcanzó su capacidad. Puedes seguir usando la vista previa.")
    key = secrets.token_urlsafe(32)
    hashed_key = owner_hash(key)
    db.execute("INSERT INTO projects VALUES (?, ?)", (hashed_key, brief.model_dump_json()))
    if public_demo:
        db.execute("INSERT INTO demo_projects VALUES (?, ?)", (hashed_key, now))
    return {"projectKey": key, "project": project_snapshot(db, hashed_key)}


def configured_agent(*, hosted: bool = False) -> BriefAgent | None:
    project = os.environ.get("ONTO_VERTEX_PROJECT", "").strip()
    model = os.environ.get("ONTO_VERTEX_MODEL", "").strip()
    if not project and not model:
        return None
    if not project or not model:
        raise RuntimeError("Set both ONTO_VERTEX_PROJECT and ONTO_VERTEX_MODEL for the agent mode.")
    try:
        from adk_brief import vertex_agent
    except ImportError as error:
        raise RuntimeError("Install the agent extra with uv sync --project backend --extra agent.") from error
    return vertex_agent(project, model, hosted=hosted)


def create_app(
    db_path: Path, agent: BriefAgent | None = None, *, pages_origin: str = "", demo_key: str = "",
    public_demo: bool = False,
) -> FastAPI:
    if public_demo:
        if not pages_origin or agent is not None:
            raise ValueError("Public demo mode requires a Pages origin and no configured agent.")
        # Never use the private demo's database in public mode.
        db_path = db_path.with_name(f"{db_path.stem}-public{db_path.suffix}")
    if pages_origin or demo_key:
        origin = urlsplit(pages_origin)
        if (
            origin.scheme != "https" or not origin.hostname or origin.username is not None
            or origin.port is not None or pages_origin != f"https://{origin.hostname}"
            or (not public_demo and not re.fullmatch(r"[A-Za-z0-9_-]{43,128}", demo_key))
        ):
            raise ValueError("Hosted mode requires an exact HTTPS Pages origin and a random URL-safe demo key in private mode.")

    def require_demo_key(x_onto_demo_key: Annotated[str | None, Header()] = None):
        if not public_demo and demo_key and not secrets.compare_digest(demo_key.encode(), (x_onto_demo_key or "").encode()):
            raise HTTPException(401, "El código de acceso de la demo no es válido.")

    demo_access = [Depends(require_demo_key)]
    agent_budget = HostedAgentBudget(lambda: connect(db_path)) if pages_origin and agent is not None else None

    @asynccontextmanager
    async def admit_agent_call(kind: str):
        if agent_budget is None:
            yield
        else:
            async with agent_budget.admit(kind):
                yield

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.db_path = db_path
        db = connect(db_path)
        try:
            db.executescript(SCHEMA)
            if agent_budget is not None:
                db.executescript(AGENT_BUDGET_SCHEMA)
            if public_demo:
                db.executescript(PUBLIC_SCHEMA)
                with db:
                    db.execute("BEGIN IMMEDIATE")
                    purge_public_projects(db, int(time.time()))
        finally:
            db.close()
        yield

    app = FastAPI(
        title="Onto demo API", lifespan=lifespan,
        docs_url=None if pages_origin else "/docs",
        redoc_url=None if pages_origin else "/redoc",
        openapi_url=None if pages_origin else "/openapi.json",
    )

    @app.middleware("http")
    async def no_store(request: Request, call_next):
        if public_demo and request.url.path.startswith("/api/") and (
            request.headers.get("origin") != pages_origin
        ):
            response = JSONResponse(status_code=403, content={"detail": "Abre la demo desde la página de Onto."})
        else:
            response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid_data(_request: Request, _error: RequestValidationError):
        return JSONResponse(status_code=422, content={"detail": "Revisa los datos del formulario."})

    def get_agent() -> BriefAgent:
        if agent is None:
            raise HTTPException(503, "Gemini no está configurado en esta demo.")
        return agent

    @app.get("/healthz", include_in_schema=False)
    def health(db: Db):
        db.execute("SELECT 1 FROM projects LIMIT 1").fetchone()
        return {"status": "ok"}

    @app.get("/api/capabilities", dependencies=demo_access)
    def capabilities():
        return {"gemini": agent is not None, **({"publicDemo": True} if public_demo else {})}

    @app.post("/api/agent/draft", response_model=DraftReply, dependencies=demo_access)
    async def draft_project(request: DraftRequest):
        brief_agent = get_agent()
        async with admit_agent_call("draft"):
            try:
                async with asyncio.timeout(AGENT_DEADLINE):
                    return await brief_agent.draft(request)
            except TimeoutError:
                raise HTTPException(504, "Gemini tardó demasiado. Puedes volver a intentar.") from None
            except Exception as error:
                logger.warning("Gemini draft unavailable (%s)", type(error).__name__)
                raise HTTPException(502, "Gemini no pudo preparar el borrador. Puedes volver a intentar.") from None

    @app.post("/api/agent/projects", status_code=201, dependencies=demo_access)
    async def save_agent_project(request: ApprovedBrief, db: Db):
        brief_agent = get_agent()
        check_service_area(request.brief)
        async with admit_agent_call("save"):
            try:
                async with asyncio.timeout(AGENT_DEADLINE):
                    return await brief_agent.save(lambda: store_project(request.brief, db))
            except TimeoutError:
                raise HTTPException(504, "Gemini tardó demasiado. El borrador sigue disponible para volver a intentar.") from None
            except Exception as error:
                logger.warning("ADK save tool unavailable (%s)", type(error).__name__)
                raise HTTPException(502, "No se pudo guardar el proyecto con ADK. Puedes volver a intentar.") from None

    @app.post("/api/projects", status_code=201, dependencies=demo_access)
    def create_project(brief: Brief, db: Db):
        check_service_area(brief)
        return store_project(brief, db, public_demo=public_demo)

    @app.get("/api/project")
    def read_project(key: Token, db: Db):
        hashed_key = owner_hash(key)
        if public_demo:
            public_project_expiry(db, hashed_key)
        return project_snapshot(db, hashed_key)

    @app.post("/api/project/invitations/{provider_id}")
    def invite_provider(provider_id: str, key: Token, db: Db):
        if provider_id not in CATALOG:
            raise HTTPException(404, "Este proveedor no está en el catálogo ficticio.")
        hashed_key = owner_hash(key)
        db.execute("BEGIN IMMEDIATE")
        if public_demo:
            expiry = public_project_expiry(db, hashed_key)
        else:
            if not db.execute("SELECT 1 FROM projects WHERE owner_hash = ?", (hashed_key,)).fetchone():
                raise HTTPException(404, "No se encontró el proyecto guardado.")
            expiry = int(time.time()) + INVITE_LIFETIME
        db.execute(
            """INSERT INTO invitations (token, owner_hash, provider_id, status, expires_at)
            VALUES (?, ?, ?, 'pending', ?) ON CONFLICT(owner_hash, provider_id) DO NOTHING""",
            (secrets.token_urlsafe(32), hashed_key, provider_id, expiry),
        )
        return project_snapshot(db, hashed_key)

    @app.get("/api/invitation")
    def read_invitation(token: Token, db: Db):
        return invitation_view(find_invitation(db, token))

    def transition(db: sqlite3.Connection, token: str, expected: str, status: str, quote: Quote | None = None):
        db.execute("BEGIN IMMEDIATE")
        invite = find_invitation(db, token)
        if invite["status"] != expected:
            raise HTTPException(409, "Esta invitación ya cambió de estado. Vuelve a cargarla para ver el resultado.")
        db.execute(
            "UPDATE invitations SET status = ?, quote = ? WHERE token = ?",
            (status, quote.model_dump_json() if quote else None, token),
        )
        return invitation_view(find_invitation(db, token))

    @app.post("/api/invitation/accept")
    def accept(token: Token, db: Db):
        return transition(db, token, "pending", "accepted")

    @app.post("/api/invitation/decline")
    def decline(token: Token, db: Db):
        return transition(db, token, "pending", "declined")

    @app.post("/api/invitation/quote")
    def submit_quote(quote: Quote, token: Token, db: Db):
        return transition(db, token, "accepted", "quoted", quote)

    if pages_origin:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[pages_origin],
            allow_methods=["GET", "POST"],
            allow_headers=["Authorization", "Content-Type", "X-Onto-Demo-Key"],
        )
    return app


pages_origin = os.environ.get("ONTO_PAGES_ORIGIN", "")
demo_key = os.environ.get("ONTO_DEMO_KEY", "")
hosted = os.environ.get("ONTO_HOSTED") == "1"
public_demo = os.environ.get("ONTO_PUBLIC_DEMO") == "1"
if hosted and (not pages_origin or (not public_demo and not demo_key)):
    raise RuntimeError("Hosted mode requires ONTO_PAGES_ORIGIN and a demo key unless public mode is enabled.")
if public_demo and not hosted:
    raise RuntimeError("ONTO_PUBLIC_DEMO is only available in hosted mode.")

app = create_app(
    Path(os.environ.get("ONTO_DB_PATH", DEFAULT_DB)), agent=configured_agent(hosted=bool(pages_origin)),
    pages_origin=pages_origin, demo_key=demo_key, public_demo=public_demo,
)
