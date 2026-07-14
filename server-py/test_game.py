# -*- coding: utf-8 -*-
"""Room / session tests for game.py. Run: python3 test_game.py"""
from __future__ import annotations

import engine as E
from game import GameHub, Session


def _msgs(session):
    out = session.outbox
    session.outbox = []
    return out


def _types(msgs):
    return [m["t"] for m in msgs]


def test_normalized_room_join():
    hub = GameHub()
    a, b = Session(hub), Session(hub)
    a.handle({"t": "join", "room": "  Room-1 ", "name": "A"})
    b.handle({"t": "join", "room": "room-1", "name": "B"})  # full-width/space/case differ
    assert a.slot == 1 and b.slot == 2
    assert a.room is b.room
    assert a.room.phase == "play"
    # both received a state message once the room filled
    assert "state" in _types(a.outbox) and "state" in _types(b.outbox)


def test_invalid_room_rejected():
    hub = GameHub()
    a = Session(hub)
    a.handle({"t": "join", "room": "   ", "name": "A"})
    assert any(m.get("code") == "invalid_room" for m in a.outbox)
    assert a.slot is None


def test_room_full():
    hub = GameHub()
    a, b, c = Session(hub), Session(hub), Session(hub)
    a.handle({"t": "join", "room": "r", "name": "A"})
    b.handle({"t": "join", "room": "r", "name": "B"})
    c.handle({"t": "join", "room": "r", "name": "C"})
    assert any(m.get("code") == "room_full" for m in c.outbox)
    assert c.slot is None


def test_turn_enforced_and_broadcast():
    hub = GameHub()
    a, b = Session(hub), Session(hub)
    a.handle({"t": "join", "room": "r", "name": "A"})
    b.handle({"t": "join", "room": "r", "name": "B"})
    _msgs(a); _msgs(b)
    # Player 2 tries to move first -> rejected.
    b.handle({"t": "move", "pieceId": "2-rat", "toCol": 6, "toRow": 3})
    assert any(m.get("code") == "not_your_turn" for m in b.outbox)
    _msgs(b)
    # Player 1 makes a legal move -> both get a state broadcast.
    a.handle({"t": "move", "pieceId": "1-rat", "toCol": 0, "toRow": 5})
    assert "state" in _types(a.outbox)
    assert "state" in _types(b.outbox)
    assert a.room.state.turn == 2


def test_win_broadcasts_over():
    hub = GameHub()
    a, b = Session(hub), Session(hub)
    a.handle({"t": "join", "room": "r", "name": "A"})
    b.handle({"t": "join", "room": "r", "name": "B"})
    _msgs(a); _msgs(b)
    # Set up a position where player 1 can step into player 2's den.
    room = a.room
    lion = E.Piece("1-lion", 1, "lion", 7, 3, 1)
    cat = E.Piece("2-cat", 2, "cat", 2, 6, 6)
    room.state = E.GameState(pieces=[lion, cat], turn=1)
    a.handle({"t": "move", "pieceId": "1-lion", "toCol": 3, "toRow": 0})
    assert room.state.winner == 1
    assert "phase" in _types(b.outbox)
    assert room.phase == "over"


def test_rematch_resets():
    hub = GameHub()
    a, b = Session(hub), Session(hub)
    a.handle({"t": "join", "room": "r", "name": "A"})
    b.handle({"t": "join", "room": "r", "name": "B"})
    a.room.state.move_count = 20
    a.room.phase = "over"
    _msgs(a); _msgs(b)
    a.handle({"t": "rematch"})
    assert a.room.state.move_count == 0
    assert a.room.phase == "play"
    assert "state" in _types(b.outbox)


def main() -> None:
    tests = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    for t in tests:
        t()
    print(f"OK: {len(tests)} game/room tests passed.")


if __name__ == "__main__":
    main()
