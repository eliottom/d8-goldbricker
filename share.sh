#!/usr/bin/env bash
# Create a temporary public URL (shareable with a friend).
# Defaults to sharing port 8000 (pairs with preview.sh); to share the web dev
# server change 8000 -> 5173.
#
#   Option A (fastest, no signup) Cloudflare Quick Tunnel:
#     bash share.sh                # requires cloudflared
#   Option B (no install, via npx) localtunnel:
#     bash share.sh lt
set -e
PORT="${PORT:-8000}"
MODE="${1:-cf}"
if [ "$MODE" = "lt" ]; then
  echo "localtunnel -> http://localhost:${PORT}"
  npx --yes localtunnel --port "${PORT}"
else
  if ! command -v cloudflared >/dev/null 2>&1; then
    echo "cloudflared is not installed. Install: brew install cloudflared  or  https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
    echo "   or use: bash share.sh lt"
    exit 1
  fi
  echo "Cloudflare Quick Tunnel -> localhost:${PORT} (a *.trycloudflare.com URL will appear below)"
  cloudflared tunnel --url "http://localhost:${PORT}"
fi
