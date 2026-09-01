# -*- coding: utf-8 -*-
"""Room / session management for online Jungle Chess.

The core is synchronous and testable (see test_game.py); main.py wraps it with
an async FastAPI WebSocket handler. Each Session collects outgoing messages in
``outbox``; the transport layer flushes them to the real socket.
"""
from __future__ import annotations

import unicodedata
from typing import Dict, List, Optional

import engine as E


def normalize_room_id(raw: object) -> str:
    """Match room codes leniently: NFKC (full-width -> ascii), trim, casefold."""
    return unicodedata.normalize("NFKC", str(raw)).strip().casefold()


class Room:
    def __init__(self, room_id: str) -> None:
        self.id = room_id
        self.state = E.initial_state()
        self.phase = "lobby"  # lobby | play | over
        self.players: Dict[int, "Session"] = {}
        self.names: Dict[int, str] = {}

    def free_slot(self) -> Optional[int]:
        for slot in (1, 2):
            if slot not in self.players:
                return slot
        return None

    def state_msg(self) -> dict:
        s = self.state
        return {
            "t": "state",
            "pieces": [p.to_dict() for p in s.pieces if p.alive],
            "turn": s.turn,
            "winner": s.winner,
            "moveCount": s.move_count,
        }

    def broadcast(self, msg: dict) -> None:
        for sess in self.players.values():
            sess.send(msg)


class GameHub:
    def __init__(self) -> None:
        self.rooms: Dict[str, Room] = {}

    def get_room(self, raw: object) -> Room:
        key = normalize_room_id(raw)
        room = self.rooms.get(key)
        if room is None:
            room = Room(key)
            self.rooms[key] = room
        return room

    # -- message dispatch --------------------------------------------------
    def handle(self, session: "Session", msg: dict) -> None:
        t = msg.get("t")
        if t == "join":
            self._join(session, msg)
        elif t == "move":
            self._move(session, msg)
        elif t == "rematch":
            self._rematch(session)
        else:
            session.send({"t": "error", "message": "unknown message", "code": "bad_message"})

    def _join(self, session: "Session", msg: dict) -> None:
        key = normalize_room_id(msg.get("room", ""))
        if not key:
            session.send({"t": "error", "message": "invalid room", "code": "invalid_room"})
            return
        room = self.get_room(key)
        slot = room.free_slot()
        if slot is None:
            session.send({"t": "error", "message": "room is full", "code": "room_full"})
            return
        session.room = room
        session.slot = slot
        session.name = str(msg.get("name") or f"Player {slot}")
        room.players[slot] = session
        room.names[slot] = session.name
        session.send({"t": "joined", "slot": slot, "room": room.id})
        # Tell each side about the other.
        other = 2 if slot == 1 else 1
        if other in room.players:
            session.send({"t": "peer", "connected": True, "name": room.names.get(other)})
            room.players[other].send({"t": "peer", "connected": True, "name": session.name})
        else:
            session.send({"t": "peer", "connected": False})
        # Start once both seats are taken.
        if len(room.players) == 2:
            room.phase = "play"
            room.broadcast({"t": "phase", "phase": room.phase})
            room.broadcast(room.state_msg())
        else:
            session.send({"t": "phase", "phase": "lobby"})

    def _move(self, session: "Session", msg: dict) -> None:
        room = session.room
        if room is None or session.slot is None:
            session.send({"t": "error", "message": "not in a room", "code": "no_room"})
            return
        if room.phase != "play":
            session.send({"t": "error", "message": "not started", "code": "not_started"})
            return
        try:
            piece_id = str(msg["pieceId"])
            to_col = int(msg["toCol"])
            to_row = int(msg["toRow"])
        except Exception:
            session.send({"t": "error", "message": "bad move", "code": "bad_message"})
            return
        try:
            new_state, _cap = E.apply_move(room.state, session.slot, piece_id, to_col, to_row)
        except E.MoveError as e:
            session.send({"t": "error", "message": e.code, "code": e.code})
            return
        room.state = new_state
        room.broadcast(room.state_msg())
        if new_state.winner:
            room.phase = "over"
            room.broadcast({"t": "phase", "phase": "over"})

    def _rematch(self, session: "Session") -> None:
        room = session.room
        if room is None:
            session.send({"t": "error", "message": "not in a room", "code": "no_room"})
            return
        room.state = E.initial_state()
        room.phase = "play" if len(room.players) == 2 else "lobby"
        room.broadcast({"t": "phase", "phase": room.phase})
        room.broadcast(room.state_msg())

    def disconnect(self, session: "Session") -> None:
        room = session.room
        if room is None or session.slot is None:
            return
        if room.players.get(session.slot) is session:
            del room.players[session.slot]
        room.phase = "lobby"
        for s in room.players.values():
            s.send({"t": "peer", "connected": False})
            s.send({"t": "phase", "phase": "lobby"})
        if not room.players:
            self.rooms.pop(room.id, None)
        session.room = None
        session.slot = None


class Session:
    def __init__(self, hub: GameHub) -> None:
        self.hub = hub
        self.room: Optional[Room] = None
        self.slot: Optional[int] = None
        self.name: Optional[str] = None
        self.outbox: List[dict] = []

    def send(self, msg: dict) -> None:
        self.outbox.append(msg)

    def handle(self, msg: dict) -> None:
        self.hub.handle(self, msg)

    def disconnect(self) -> None:
        self.hub.disconnect(self)
