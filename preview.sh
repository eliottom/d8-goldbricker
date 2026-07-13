#!/usr/bin/env bash
# Fastest preview: zero install, zero build -- just serve the single-file
# play.html (Local 2P + vs Bot).
# Usage: bash preview.sh   ->  open http://localhost:8000/play.html
set -e
PORT="${PORT:-8000}"
cd "$(dirname "$0")"
echo "Preview:  http://localhost:${PORT}/play.html"
echo "   (Ctrl+C to stop)"
# Python's built-in HTTP server needs nothing installed.
python3 -m http.server "${PORT}"
