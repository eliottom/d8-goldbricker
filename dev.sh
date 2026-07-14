#!/usr/bin/env bash
# Start the FastAPI backend (:8787) and the Vite dev server (:5173) together.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"

cleanup() { kill 0 2>/dev/null || true; }
trap cleanup EXIT INT TERM

# --- backend ---
(
  cd "$ROOT/server-py"
  if [ ! -d .venv ]; then python3 -m venv .venv; fi
  source .venv/bin/activate
  pip install -q -r requirements.txt
  uvicorn main:app --host 0.0.0.0 --port 8787
) &

# --- frontend ---
(
  cd "$ROOT/web"
  if [ ! -d node_modules ]; then npm install; fi
  npm run dev -- --host 0.0.0.0 --port 5173
) &

wait
