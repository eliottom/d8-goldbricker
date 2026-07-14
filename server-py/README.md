# server-py — FastAPI backend

Authoritative online-play server for Jungle Clash.

- `engine.py` — rules engine (Python mirror of `packages/shared/src/jungle.ts`).
- `game.py` — rooms & sessions (synchronous, testable core).
- `main.py` — FastAPI app: `GET /play.html`, `GET /health`, `WS /ws`.

## Run

```bash
./run.sh                       # venv + deps + uvicorn on :8787
# or
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8787 --reload
```

## Tests (no dependencies required)

```bash
python3 test_engine.py   # rules
python3 test_game.py     # rooms & sessions
```

## WebSocket protocol

Client -> server: `{t:"join",room,name}`, `{t:"move",pieceId,toCol,toRow}`, `{t:"rematch"}`.
Server -> client: `{t:"joined",slot,room}`, `{t:"peer",connected,name?}`,
`{t:"phase",phase}`, `{t:"state",pieces,turn,winner,moveCount}`, `{t:"error",message,code?}`.

