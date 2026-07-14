#!/usr/bin/env bash
# Quick shared preview using ONLY Python (no Node needed): serves the standalone
# web/public/play.html plus the /ws game socket on one port.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT/server-py"
if [ ! -d .venv ]; then python3 -m venv .venv; fi
source .venv/bin/activate
pip install -q -r requirements.txt
echo "Open  http://localhost:8787/play.html"
echo "In GitHub Codespaces: forward port 8787, set visibility Public, share that URL."
exec uvicorn main:app --host 0.0.0.0 --port 8787
