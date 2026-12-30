# My Financial Planner

Personal finance planner: cooperative loan/savings passbook, budgeting, wedding
fund, goals, loan simulator, relocation costs and what-if scenarios.

Single deployable project: a **React + Vite + Tailwind** frontend built to
static files and served by a **FastAPI** backend, with state persisted in
**Neon Postgres**.

```
mfp/
├── backend/          FastAPI app (API + serves frontend/dist)
│   └── app/
│       ├── main.py   routes: /api/health, /api/state (GET/PUT), SPA fallback
│       ├── db.py     Postgres store + JSON-file fallback
│       └── config.py env loading
├── frontend/         Vite + React + TypeScript + Tailwind
│   └── src/
│       ├── lib/      finance.ts (calculations), data.ts (seed),
│       │             normalize.ts (migrations), engine.ts (view models),
│       │             api.ts, format.ts
│       ├── components/  ui.tsx, Crud.tsx
│       ├── views/    9 tabs
│       └── store.tsx state + persistence
├── Dockerfile        multi-stage: node build -> python runtime
├── render.yaml       Render blueprint (web service, docker runtime)
└── .env.example      DATABASE_URL template
```

## Data model

The whole planner state is **one JSON blob** stored as a single JSONB row
(`planner_state`, `id = 1`) — same shape the app previously kept in
`localStorage`. On first load the frontend:

1. `GET /api/state` — uses server data if present (normalized on read).
2. Falls back to legacy `localStorage["mfp-web-v1"]` / `mfp-state-v2`, then
   uploads it to the server (one-time migration of existing browser data).
3. Otherwise starts from the built-in seed.

Every change is mirrored to `localStorage` immediately and debounced-PUT to
the server (~800 ms), with a `keepalive` flush on tab close.

## Local development

```bash
# terminal 1 — backend (needs DATABASE_URL or falls back to backend/data/state.json)
python -m venv .venv && .venv/Scripts/activate   # or: source .venv/bin/activate
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env            # fill in DATABASE_URL
uvicorn backend.app.main:app --reload --port 8000

# terminal 2 — frontend (proxies /api -> :8000)
cd frontend
npm install
npm run dev                                      # http://localhost:5173
```

Without `DATABASE_URL` the backend persists to `backend/data/state.json`
(git-ignored) so the app still runs fully offline.

## Tests

```bash
cd frontend && node src/lib/finance.test.ts      # calculation engine tests
```

## Deploy to Render

Option A — Blueprint (recommended):

1. Push this repo to GitHub/GitLab.
2. Render dashboard → **New → Blueprint** → pick the repo.
   `render.yaml` creates a Docker web service automatically.
3. When prompted (or afterwards under Environment), set `DATABASE_URL` to the
   Neon **pooled** connection string.

Option B — Manual:

- Runtime: **Docker**, Dockerfile path `./Dockerfile`, health check `/api/health`.
- Env var: `DATABASE_URL` = Neon pooled string.

The Dockerfile builds the frontend (`npm run build` → `frontend/dist`) and the
backend in one image; FastAPI serves both the API and the static SPA.

### Getting DATABASE_URL from Neon

```bash
neon projects create --name mfp --region-id aws-us-east-2
neon connection-string --project-id <project-id> --pooled
```

The `planner_state` table is created automatically on startup
(`CREATE TABLE IF NOT EXISTS`), so no manual migration is needed.

## API

| Method | Path         | Description                                  |
| ------ | ------------ | -------------------------------------------- |
| GET    | `/api/health`| Liveness probe                               |
| GET    | `/api/state` | `{ exists, data }` — the planner blob        |
| PUT    | `/api/state` | `{ data }` — replace the whole blob          |
| GET    | `/*`         | Built frontend (SPA fallback to index.html)  |

## Notes

- All money math lives in `frontend/src/lib/finance.ts` and is covered by
  `finance.test.ts`; the UI is a thin React layer over `engine.ts` view-models.
- The app is single-user by design (one shared state blob).
# mfp
