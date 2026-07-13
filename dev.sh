#!/usr/bin/env bash
# Full online-match dev stack: Python backend (FastAPI/8787) + Vite web (5173).
set -e
cd "$(dirname "$0")"

# 1) Python backend (auto-creates venv + installs deps).
bash server-py/run.sh &
BE=$!
trap 'kill $BE 2>/dev/null' EXIT INT TERM

# 2) Web frontend.
if [ ! -d node_modules ]; then
  echo "Installing web dependencies (first run)..."
  npm install
fi
echo "web -> http://localhost:5173 (Python backend -> 8787)"
npm run dev:web
