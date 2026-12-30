import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import db as db_module
from .config import FRONTEND_DIST

log = logging.getLogger("mfp")
logging.basicConfig(level=logging.INFO)

store: Optional[db_module.StateStore] = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global store
    store = db_module.build_store()
    backend = "postgres" if isinstance(store, db_module.PostgresStore) else "json-file"
    log.info("state store: %s", backend)
    yield


app = FastAPI(title="My Financial Planner", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    backend = "unknown"
    if store is not None:
        backend = "postgres" if isinstance(store, db_module.PostgresStore) else "json-file"
    return {"status": "ok", "store": backend}


@app.get("/api/state")
def get_state() -> dict[str, Any]:
    data = store.get() if store else None
    return {"exists": data is not None, "data": data}


class StateBody(BaseModel):
    data: dict[str, Any]

class RegisterBody(BaseModel):
    email: str
    password: str
    name: str

class LoginBody(BaseModel):
    email: str
    password: str


@app.put("/api/state")
def put_state(body: StateBody) -> dict[str, Any]:
    if store is None:
        raise HTTPException(status_code=503, detail="store not ready")
    updated_at = store.put(body.data)
    return {"ok": True, "updated_at": updated_at}


@app.post("/api/auth/register")
def register(body: RegisterBody) -> dict[str, Any]:
    if store is None:
        raise HTTPException(status_code=503, detail="store not ready")
    try:
        user = store.create_user(body.email, body.password, body.name)
        return {"ok": True, "user": {"id": user["id"], "email": user["email"], "name": user["name"]}}
    except Exception as e:
        if "unique constraint" in str(e).lower() or "duplicate key" in str(e).lower():
            raise HTTPException(status_code=400, detail="Email already registered")
        raise HTTPException(status_code=500, detail="Registration failed")


@app.post("/api/auth/login")
def login(body: LoginBody) -> dict[str, Any]:
    if store is None:
        raise HTTPException(status_code=503, detail="store not ready")
    user = store.verify_user(body.email, body.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return {"ok": True, "user": {"id": user["id"], "email": user["email"], "name": user["name"]}}


# --- Serve the built Vite frontend -------------------------------------------

if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}")
    def spa(full_path: str):
        # API routes are registered above and take precedence.
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404)
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
else:
    @app.get("/")
    def no_frontend():
        return JSONResponse(
            {
                "detail": "Frontend not built. Run `npm install && npm run build` "
                "in frontend/ or set up the Docker image."
            },
            status_code=503,
        )
