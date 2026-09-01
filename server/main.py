# -*- coding: utf-8 -*-
"""FastAPI app: game WebSocket + REST API (auth, membership, admin dashboard).

The membership module is mounted as self-contained routers, so it can be
removed by deleting membership*.py + auth_routes.py + payments.py and dropping
these ``include_router`` lines — the game keeps working unchanged.
"""
from __future__ import annotations

import json
import os

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from game import GameHub, Session

app = FastAPI(title="Jungle Clash server")
hub = GameHub()

# ---- Membership module (optional, self-contained) -----------------------
try:
    from auth_routes import router as auth_router
    from membership_routes import router as membership_router

    app.include_router(auth_router)
    app.include_router(membership_router)
    _MEMBERSHIP = True
except Exception as exc:  # pragma: no cover - keeps game usable if module absent
    print(f"[membership] disabled: {exc}")
    _MEMBERSHIP = False

app.add_middleware(
    CORSMiddleware,
    allow_origins=json.loads(os.environ.get("CORS_ORIGINS", '["*"]')),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
async def health() -> JSONResponse:
    return JSONResponse({"ok": True, "rooms": len(hub.rooms), "membership": _MEMBERSHIP})


def _persist_result(room) -> None:
    """Best-effort record of a finished game into the shared SQLite DB. Failures
    never affect gameplay."""
    if not _MEMBERSHIP:
        return
    try:
        import membership as M
        from db import open_conn

        s = room.state
        winner_slot = s.winner
        p1 = room.names.get(1)
        p2 = room.names.get(2)
        winner_name = room.names.get(winner_slot) if winner_slot else None
        conn = open_conn()
        try:
            M.record_game_result(
                conn,
                room=room.id,
                player1=p1,
                player2=p2,
                winner_slot=winner_slot,
                winner_name=winner_name,
                moves=s.move_count,
            )
        finally:
            conn.close()
    except Exception as exc:  # pragma: no cover
        print(f"[membership] result not recorded: {exc}")


async def _flush(session: Session) -> None:
    """Send every queued message for all sessions currently in the room."""
    sessions = set()
    if session.room is not None:
        sessions.update(session.room.players.values())
    sessions.add(session)
    for s in sessions:
        ws = getattr(s, "ws", None)
        while s.outbox:
            msg = s.outbox.pop(0)
            if ws is not None:
                try:
                    await ws.send_text(json.dumps(msg))
                except Exception:
                    pass


@app.websocket("/ws")
async def ws_endpoint(websocket: WebSocket) -> None:
    await websocket.accept()
    session = Session(hub)
    setattr(session, "ws", websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except Exception:
                msg = {}
            room_before = session.room
            winner_before = room_before.state.winner if room_before is not None else None
            session.handle(msg)
            await _flush(session)
            # Also flush peers that may have received messages.
            if room_before is not None and room_before is not session.room:
                for s in list(room_before.players.values()):
                    await _flush(s)
            # Record the result exactly once, when a winner first appears.
            room_now = session.room
            if room_now is not None and winner_before is None and room_now.state.winner:
                _persist_result(room_now)
    except WebSocketDisconnect:
        room = session.room
        session.disconnect()
        if room is not None:
            for s in list(room.players.values()):
                await _flush(s)
