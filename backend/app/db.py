"""Planner state persistence.

Primary store: Neon Postgres (single JSONB row).
Fallback: local JSON file, used when DATABASE_URL is unset so the app still
runs for local development.
"""

import json
import logging
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional, Protocol

import bcrypt
import psycopg
from psycopg.types.json import Jsonb

from .config import DATA_FILE, DATABASE_URL

log = logging.getLogger("mfp.db")

TABLE = "planner_state"
ROW_ID = 1


class StateStore(Protocol):
    def get(self) -> Optional[dict[str, Any]]: ...
    def put(self, data: dict[str, Any]) -> str: ...  # returns updated_at iso


class PostgresStore:
    def __init__(self, dsn: str) -> None:
        self.dsn = dsn

    def _connect(self) -> psycopg.Connection:
        # Neon free-tier computes suspend when idle; the first connections
        # during wake-up can fail, so retry with backoff.
        last: Exception | None = None
        for attempt in range(6):
            try:
                return psycopg.connect(self.dsn, autocommit=True)
            except psycopg.OperationalError as e:
                last = e
                time.sleep(2 * (attempt + 1))
        raise last  # type: ignore[misc]

    def ensure_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
                f"""
                CREATE TABLE IF NOT EXISTS {TABLE} (
                    id INTEGER PRIMARY KEY CHECK (id = {ROW_ID}),
                    data JSONB NOT NULL,
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id SERIAL PRIMARY KEY,
                    email VARCHAR(255) UNIQUE NOT NULL,
                    password_hash VARCHAR(255) NOT NULL,
                    name VARCHAR(255),
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                )
                """
            )

    def get(self) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                f"SELECT data FROM {TABLE} WHERE id = %s", (ROW_ID,)
            ).fetchone()
        return row[0] if row else None

    def put(self, data: dict[str, Any]) -> str:
        with self._connect() as conn:
            row = conn.execute(
                f"""
                INSERT INTO {TABLE} (id, data, updated_at)
                VALUES (%s, %s, now())
                ON CONFLICT (id) DO UPDATE
                SET data = EXCLUDED.data, updated_at = now()
                RETURNING updated_at
                """,
                (ROW_ID, Jsonb(data)),
            ).fetchone()
        return row[0].isoformat()

    def create_user(self, email: str, password: str, name: str) -> dict[str, Any]:
        password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        with self._connect() as conn:
            row = conn.execute(
                """
                INSERT INTO users (email, password_hash, name)
                VALUES (%s, %s, %s)
                RETURNING id, email, name, created_at
                """,
                (email, password_hash, name),
            ).fetchone()
        return {
            "id": row[0],
            "email": row[1],
            "name": row[2],
            "created_at": row[3].isoformat(),
        }

    def verify_user(self, email: str, password: str) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, email, password_hash, name, created_at FROM users WHERE email = %s",
                (email,),
            ).fetchone()
        if not row:
            return None
        if bcrypt.checkpw(password.encode("utf-8"), row[2].encode("utf-8")):
            return {
                "id": row[0],
                "email": row[1],
                "name": row[3],
                "created_at": row[4].isoformat(),
            }
        return None


class JsonFileStore:
    """Local-dev fallback: persists the blob to backend/data/state.json."""

    def __init__(self, path: Path) -> None:
        self.path = path

    def get(self) -> Optional[dict[str, Any]]:
        if not self.path.exists():
            return None
        try:
            return json.loads(self.path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            return None

    def put(self, data: dict[str, Any]) -> str:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(
            json.dumps(data, ensure_ascii=False), encoding="utf-8"
        )
        return datetime.now(timezone.utc).isoformat()


def build_store() -> StateStore:
    if DATABASE_URL:
        store: StateStore = PostgresStore(DATABASE_URL)
        try:
            store.ensure_schema()
            return store
        except Exception:
            log.exception("Postgres unavailable at startup — falling back to JSON file")
    return JsonFileStore(DATA_FILE)
