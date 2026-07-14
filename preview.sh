#!/usr/bin/env bash
# Build the web app and serve the production preview together with the backend.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"

cleanup() { kill 0 2>/dev/null || true; }
trap cleanup EXIT INT TERM

(
  cd "$ROOT/server-py"
  if [ ! -d .venv ]; then python3 -m venv .venv; fi
  source .venv/bin/activate
  pip install -q -r requirements.txt
  uvicorn main:app --host 0.0.0.0 --port 8787
) &

(
  cd "$ROOT/web"
  if [ ! -d node_modules ]; then npm install; fi
  npm run build
  npm run preview -- --host 0.0.0.0 --port 4173
) &

wait
