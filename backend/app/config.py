import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]

load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR / "backend" / ".env")

DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()

# Where the built frontend lives (frontend/dist after `npm run build`).
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"

# Fallback JSON-file storage when DATABASE_URL is not set (local dev).
DATA_DIR = BASE_DIR / "backend" / "data"
DATA_FILE = DATA_DIR / "state.json"
