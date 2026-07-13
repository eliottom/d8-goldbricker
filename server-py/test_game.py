# -*- coding: utf-8 -*-
"""Room / matchmaking state machine tests (no FastAPI needed): python test_game.py"""
import asyncio

import game


class FakeConn:
    def __init__(self, name):
        self.name = name
        self.sent = []

    async def send(self, msg):
        self.sent.append(msg)

    def phases(self):
        return [m["phase"] for m in self.sent if m["t"] == "phase"]

    def joined(self):
        return next((m for m in self.sent if m["t"] == "joined"), None)


async def test_clean_two_player_join():
    hub = game.GameHub()
    a, b = FakeConn("A"), FakeConn("B")
    sa, sb = game.Session(hub, a), game.Session(hub, b)

    await sa.handle({"t": "join", "room": "r1", "name": "A"})
    assert "place" not in a.phases(), "A alone should not enter place"

    await sb.handle({"t": "join", "room": "r1", "name": "B"})
    assert "place" in a.phases(), "A should receive place after B joins"
    assert "place" in b.phases(), "B should receive place"
    assert {a.joined()["slot"], b.joined()["slot"]} == {1, 2}, "slots should be 1 and 2"
    print("PASS clean two-player join -> both enter place")


async def test_late_joiner_midgame_no_hang():
    """Reproduces the original bug: a late joiner used to hang forever when the room was no longer in the lobby."""
    hub = game.GameHub()
    a, b = FakeConn("A"), FakeConn("B")
    sa, sb = game.Session(hub, a), game.Session(hub, b)
    await sa.handle({"t": "join", "room": "r2", "name": "A"})
    await sb.handle({"t": "join", "room": "r2", "name": "B"})  # phase -> place

    await sa.disconnect()  # A leaves; room phase stays "place" with 1 player left
    c = FakeConn("C")
    sc = game.Session(hub, c)
    await sc.handle({"t": "join", "room": "r2", "name": "C"})
    assert "place" in c.phases(), "late joiner must receive the current phase (must not hang)"
    print("PASS late joiner receives current phase (bug fixed)")


async def test_ready_starts_evolution():
    hub = game.GameHub()
    a, b = FakeConn("A"), FakeConn("B")
    sa, sb = game.Session(hub, a), game.Session(hub, b)
    await sa.handle({"t": "join", "room": "r3", "name": "A"})
    await sb.handle({"t": "join", "room": "r3", "name": "B"})
    room = hub.rooms["r3"]
    room.settings["gens"] = 2
    room.settings["rounds"] = 1  # avoid the 2.5s inter-round wait

    await sa.handle({"t": "ready"})
    await sb.handle({"t": "ready"})
    await asyncio.sleep(0.4)  # let the run_evolution task finish
    assert "evolve" in a.phases(), "both ready should move to evolve"
    assert any(m["t"] == "result" for m in a.sent), "should receive result"
    print("PASS both ready -> evolve -> result")


async def main():
    await test_clean_two_player_join()
    await test_late_joiner_midgame_no_hang()
    await test_ready_starts_evolution()
    print("\nALL GAME TESTS PASSED")


if __name__ == "__main__":
    asyncio.run(main())
