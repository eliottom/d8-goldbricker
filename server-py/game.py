# -*- coding: utf-8 -*-
"""
Cell Wars - framework-agnostic game state machine (unit-testable, no FastAPI).

main.py only wraps the WebSocket into a Conn that exposes `async send(dict)`;
all room / matchmaking / evolution logic lives here so it can be tested with a
fake Conn.
"""
from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Optional

import numpy as np

import engine

DEFAULT_SETTINGS = {
    "width": 32,
    "height": 32,
    "budget": 18,
    "gens": 24,
    "rounds": 3,
    "wrap": True,
}


@dataclass
class Player:
    slot: int
    name: str
    conn: object  # any object exposing async send(dict)
    ready: bool = False


@dataclass
class Room:
    id: str
    settings: dict
    grid: np.ndarray
    players: list = field(default_factory=list)
    phase: str = "lobby"
    round: int = 1
    cum: dict = field(default_factory=lambda: {"p1": 0, "p2": 0})
    evolving: bool = False


async def _safe_send(conn, msg: dict) -> None:
    try:
        await conn.send(msg)
    except Exception:
        pass


class GameHub:
    def __init__(self) -> None:
        self.rooms: dict[str, Room] = {}

    def get_room(self, room_id: str) -> Room:
        r = self.rooms.get(room_id)
        if r is None:
            s = dict(DEFAULT_SETTINGS)
            r = Room(id=room_id, settings=s, grid=engine.create_grid(s["width"], s["height"]))
            self.rooms[room_id] = r
        return r

    async def broadcast(self, room: Room, msg: dict) -> None:
        await asyncio.gather(*[_safe_send(p.conn, msg) for p in room.players])

    async def send_grid(self, room: Room) -> None:
        await self.broadcast(
            room,
            {"t": "grid", "grid": engine.encode_grid(room.grid), "live": engine.score(room.grid)},
        )

    async def send_phase(self, room: Room, conn) -> None:
        """Send the current phase to a single connection (so a late joiner is not stuck in the lobby)."""
        await _safe_send(conn, {"t": "phase", "phase": room.phase, "round": room.round})

    async def start_placement(self, room: Room) -> None:
        room.phase = "place"
        for p in room.players:
            p.ready = False
        await self.broadcast(room, {"t": "phase", "phase": "place", "round": room.round})
        await self.send_grid(room)

    async def run_evolution(self, room: Room) -> None:
        if room.evolving:
            return
        room.evolving = True
        room.phase = "evolve"
        await self.broadcast(room, {"t": "phase", "phase": "evolve", "round": room.round})
        wrap = room.settings["wrap"]
        for _ in range(room.settings["gens"]):
            room.grid = engine.step(room.grid, wrap)
            await self.send_grid(room)
            await asyncio.sleep(0.09)
        room.evolving = False
        await self.conclude_round(room)

    async def conclude_round(self, room: Room) -> None:
        sc = engine.score(room.grid)
        room.cum["p1"] += sc["p1"]
        room.cum["p2"] += sc["p2"]
        final = room.round >= room.settings["rounds"]
        await self.broadcast(
            room,
            {
                "t": "result",
                "round": room.round,
                "roundScore": sc,
                "cumScore": dict(room.cum),
                "final": final,
            },
        )
        if final:
            room.phase = "over"
        else:
            room.phase = "between"
            room.round += 1
            await asyncio.sleep(2.5)
            if room.id in self.rooms:
                await self.start_placement(room)


class Session:
    """Lifecycle and message handling for a single WebSocket connection."""

    def __init__(self, hub: GameHub, conn) -> None:
        self.hub = hub
        self.conn = conn
        self.room: Optional[Room] = None
        self.me: Optional[Player] = None

    async def handle(self, msg: dict) -> None:
        t = msg.get("t")
        hub = self.hub

        if t == "join":
            room = hub.get_room(msg["room"])
            if len(room.players) >= 2:
                await _safe_send(self.conn, {"t": "error", "message": "Room is full", "code": "room_full"})
                return
            slot = 2 if any(p.slot == 1 for p in room.players) else 1
            me = Player(slot=slot, name=msg.get("name") or f"Player {slot}", conn=self.conn)
            room.players.append(me)
            self.room = room
            self.me = me
            await _safe_send(self.conn, {"t": "joined", "slot": slot, "room": room.id, "settings": room.settings})
            await hub.broadcast(room, {"t": "peer", "connected": True, "name": me.name})
            if len(room.players) == 2 and room.phase == "lobby":
                await hub.start_placement(room)
            else:
                # Always tell a new joiner the current phase, whatever it is,
                # so they never get stuck on "Waiting...".
                await hub.send_phase(room, self.conn)
                await hub.send_grid(room)
            return

        room = self.room
        me = self.me
        if room is None or me is None:
            return

        if t == "place" and room.phase == "place":
            budget = room.settings["budget"]
            flat = room.grid.reshape(-1)
            owned = int((flat == me.slot).sum())
            for i in msg.get("cells", []):
                if not isinstance(i, int) or i < 0 or i >= flat.size:
                    continue
                if flat[i] == me.slot:
                    flat[i] = 0
                    owned -= 1
                elif flat[i] == 0 and owned < budget:
                    flat[i] = me.slot
                    owned += 1
            await hub.send_grid(room)

        elif t == "clear" and room.phase == "place":
            room.grid[room.grid == me.slot] = 0
            await hub.send_grid(room)

        elif t == "ready" and room.phase == "place":
            me.ready = True
            await hub.broadcast(room, {"t": "ready", "slot": me.slot, "ready": True})
            if len(room.players) == 2 and all(p.ready for p in room.players):
                asyncio.create_task(hub.run_evolution(room))

        elif t == "rematch" and room.phase == "over":
            room.grid = engine.create_grid(room.settings["width"], room.settings["height"])
            room.round = 1
            room.cum = {"p1": 0, "p2": 0}
            await hub.start_placement(room)

    async def disconnect(self) -> None:
        room = self.room
        me = self.me
        if room is None or me is None:
            return
        room.players = [p for p in room.players if p is not me]
        await self.hub.broadcast(room, {"t": "peer", "connected": False, "name": me.name})
        if not room.players:
            self.hub.rooms.pop(room.id, None)
