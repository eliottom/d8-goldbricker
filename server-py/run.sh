#!/usr/bin/env bash
# Start the Python backend (FastAPI + WebSocket) on port 8787.
set -e
cd "$(dirname "$0")"
if [ ! -d .venv ]; then
  echo "Creating venv and installing dependencies..."
  python3 -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
fi
echo "Python backend -> http://localhost:8787   (WS: ws://localhost:8787/ws)"
exec .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8787 --reload
