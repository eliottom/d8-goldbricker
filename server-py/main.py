# -*- coding: utf-8 -*-
"""FastAPI app: serves the standalone play.html and the /ws game socket."""
from __future__ import annotations

import json
import os

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse

from game import GameHub, Session

app = FastAPI(title="Jungle Clash server")
hub = GameHub()

_PLAY_HTML = os.path.join(os.path.dirname(__file__), "..", "web", "public", "play.html")


@app.get("/health")
async def health() -> JSONResponse:
    return JSONResponse({"ok": True, "rooms": len(hub.rooms)})


@app.get("/play.html")
async def play_html() -> FileResponse:
    return FileResponse(_PLAY_HTML, media_type="text/html")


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
            session.handle(msg)
            await _flush(session)
            # Also flush peers that may have received messages.
            if room_before is not None and room_before is not session.room:
                for s in list(room_before.players.values()):
                    await _flush(s)
    except WebSocketDisconnect:
        room = session.room
        session.disconnect()
        if room is not None:
            for s in list(room.players.values()):
                await _flush(s)
