#!/usr/bin/env bash
# Jungle Clash dev helper.
#
# Native mode (no Docker) — hot-reload for day-to-day coding:
#   ./dev.sh                FastAPI :8000 + Vite :5173 (or next free ports)
#   ./dev.sh native
#
# Container mode — Docker Compose, or Opossum when Docker is unavailable:
#   ./dev.sh up             build + start in the foreground (Ctrl-C to stop)
#   ./dev.sh up -d          build + start detached (background)
#   ./dev.sh down           stop and remove the containers
#   ./dev.sh restart        down, then rebuild + start detached
#   ./dev.sh rebuild        rebuild with no build cache, then start detached
#   ./dev.sh logs           follow container logs (Ctrl-C to detach)
#   ./dev.sh ps             show container status
#   ./dev.sh build          build images only
#
# Opossum uses docker-compose.apple.yml and starts multi-service stacks detached.
# Any extra arguments are forwarded to the selected container CLI, e.g.:
#   ./dev.sh logs server
#   ./dev.sh up --force-recreate
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

# --- resolve Docker Compose or the Apple Container/Opossum alternative -------
COMPOSE=()
IS_OPOSSUM=0

resolve_compose() {
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    if docker compose version >/dev/null 2>&1; then
      COMPOSE=(docker compose)
      return
    elif command -v docker-compose >/dev/null 2>&1; then
      COMPOSE=(docker-compose)
      return
    fi
  fi

  if command -v opossum >/dev/null 2>&1; then
    if [ ! -f docker-compose.apple.yml ]; then
      echo "error: docker-compose.apple.yml not found." >&2
      exit 1
    fi
    COMPOSE=(opossum -f docker-compose.apple.yml)
    IS_OPOSSUM=1
    echo "Docker is unavailable; using Opossum with docker-compose.apple.yml."
    return
  fi

  echo "error: Docker Compose and Opossum are unavailable." >&2
  echo "       Start Docker, or install Opossum with Apple Container." >&2
  exit 127
}

compose() {
  "${COMPOSE[@]}" "$@"
}

find_available_port() {
  python3 - "$1" <<'PY'
import socket
import sys

port = int(sys.argv[1])
while port <= 65535:
    try:
        with socket.create_server(("0.0.0.0", port)):
            print(port)
            break
    except OSError:
        port += 1
else:
    raise SystemExit("no available port")
PY
}

# --- native dev: FastAPI + Vite side by side ---------------------------------
run_native() {
  local backend_port frontend_port
  backend_port="$(find_available_port 8000)"
  frontend_port="$(find_available_port 5173)"

  cleanup() { kill 0 2>/dev/null || true; }
  trap cleanup EXIT INT TERM

  echo "Backend: http://localhost:$backend_port"
  echo "Frontend: http://localhost:$frontend_port"

  ( # backend
    cd "$ROOT/server"
    if [ ! -d .venv ]; then python3 -m venv .venv; fi
    # shellcheck disable=SC1091
    source .venv/bin/activate
    pip install -q -r requirements.txt
    exec uvicorn main:app --host 0.0.0.0 --port "$backend_port"
  ) &

  ( # frontend
    cd "$ROOT/frontend"
    if [ ! -d node_modules ]; then npm install; fi
    JUNGLE_BACKEND_PORT="$backend_port" JUNGLE_FRONTEND_PORT="$frontend_port" \
      exec npm run dev -- --host 0.0.0.0 --port "$frontend_port"
  ) &

  wait
}

cmd="${1:-native}"
[ $# -gt 0 ] && shift || true

case "$cmd" in
  up|down|restart|rebuild|logs|ps|build) resolve_compose ;;
esac

case "$cmd" in
  native|dev)
    run_native
    ;;
  up)
    if [ "$IS_OPOSSUM" -eq 1 ]; then
      if [ "${1:-}" = "-d" ]; then shift; fi
      compose up --build --remove-orphans "$@"
    else
      # Docker Compose defaults to foreground; pass -d yourself for detached.
      compose up --build "$@"
    fi
    ;;
  down)
    if [ "$IS_OPOSSUM" -eq 1 ]; then
      compose down --remove-orphans "$@"
    else
      compose down "$@"
    fi
    ;;
  restart)
    if [ "$IS_OPOSSUM" -eq 1 ]; then
      compose down --remove-orphans
      compose up --build --remove-orphans "$@"
    else
      compose down
      compose up --build -d "$@"
    fi
    compose ps
    ;;
  rebuild)
    if [ "$IS_OPOSSUM" -eq 1 ]; then
      # ponytail: opossum has no --no-cache and drops build.no_cache from the
      # compose file, so drive Apple's builder directly. Opossum tags images
      # <project>-<service>:latest; each buildable service keeps its Dockerfile
      # at <service>/Dockerfile.
      for service in ${@:-server frontend}; do
        container build --no-cache \
          -t "d8-goldbricker-$service:latest" \
          -f "$service/Dockerfile" "$ROOT"
      done
      compose up --remove-orphans
    else
      compose build --no-cache "$@"
      compose up -d
    fi
    compose ps
    ;;
  logs)
    if [ "$IS_OPOSSUM" -eq 1 ]; then
      compose logs --follow "$@"
    else
      compose logs -f "$@"
    fi
    ;;
  ps)
    compose ps "$@"
    ;;
  build)
    compose build "$@"
    ;;
  -h|--help|help)
    sed -n '2,21p' "$0"
    ;;
  *)
    echo "error: unknown command '$cmd'" >&2
    echo "usage: ./dev.sh [native|up|down|restart|rebuild|logs|ps|build]" >&2
    exit 2
    ;;
esac
