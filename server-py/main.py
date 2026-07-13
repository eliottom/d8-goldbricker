# -*- coding: utf-8 -*-
"""
Cell Wars - FastAPI + WebSocket server (thin adapter layer).
The real game logic lives in game.py (which is unit-testable).

Shares the same JSON protocol and port (8787) with the frontend.
Run: uvicorn main:app --port 8787 --reload
"""
from __future__ import annotations

import json

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

import game

app = FastAPI(title="Cell Wars Server")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

hub = game.GameHub()


class WSConn:
    """Wrap a Starlette WebSocket into the async send(dict) that game.py expects."""

    def __init__(self, ws: WebSocket) -> None:
        self.ws = ws

    async def send(self, msg: dict) -> None:
        await self.ws.send_text(json.dumps(msg))


@app.get("/")
async def root():
    return {"ok": True, "service": "cell-wars-server", "backend": "python-fastapi", "rooms": len(hub.rooms)}


@app.get("/health")
async def health():
    return {"ok": True}


@app.websocket("/ws")
async def ws_endpoint(websocket: WebSocket):
    await websocket.accept()
    session = game.Session(hub, WSConn(websocket))
    try:
        while True:
            raw = await websocket.receive_text()
            await session.handle(json.loads(raw))
    except WebSocketDisconnect:
        pass
    finally:
        await session.disconnect()
