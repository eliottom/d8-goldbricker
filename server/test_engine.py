# -*- coding: utf-8 -*-
"""Rules tests for engine.py. Run: python3 test_engine.py"""
from __future__ import annotations

import engine as E
from engine import GameState, Piece


def _state(pieces, turn=1):
    return GameState(pieces=pieces, turn=turn, winner=0, move_count=0)


def _p(owner, animal, col, row):
    return Piece(f"{owner}-{animal}", owner, animal, E.RANK_OF[animal], col, row)


def _dests(state, piece):
    return set(E.legal_destinations(state, piece))


def test_initial_setup():
    s = E.initial_state()
    assert len([p for p in s.pieces if p.alive]) == 16
    assert E.piece_at(s.pieces, 0, 8).animal == "lion"
    assert E.piece_at(s.pieces, 6, 0).animal == "lion"  # p2 mirror
    assert s.turn == 1 and s.winner == 0


def test_water_only_rat():
    rat = _p(1, "rat", 1, 2)
    wolf = _p(1, "wolf", 4, 2)
    s = _state([rat, wolf])
    assert (1, 3) in _dests(s, rat)  # rat can enter water
    assert (4, 3) not in _dests(s, wolf)  # wolf cannot enter water


def test_lion_jumps_river():
    lion = _p(1, "lion", 1, 2)
    s = _state([lion])
    # Column 1 water is rows 3,4,5 -> lion jumps from row 2 to row 6.
    assert (1, 6) in _dests(s, lion)


def test_rat_blocks_jump():
    lion = _p(1, "lion", 1, 2)
    rat = _p(2, "rat", 1, 4)  # sits in the water path
    s = _state([lion, rat])
    assert (1, 6) not in _dests(s, lion)


def test_rank_capture():
    wolf = _p(1, "wolf", 3, 3)  # not water (col 3 is land)
    cat = _p(2, "cat", 3, 4)
    dog = _p(2, "dog", 3, 2)
    s = _state([wolf, cat, dog])
    assert (3, 4) in _dests(s, wolf)  # wolf(4) takes cat(2)
    assert (3, 2) in _dests(s, wolf)  # wolf(4) takes dog(3)
    # A cat cannot take the wolf.
    assert (3, 3) not in _dests(s, cat)


def test_rat_beats_elephant():
    rat = _p(1, "rat", 3, 3)
    ele = _p(2, "elephant", 3, 4)
    s = _state([rat, ele])
    assert E.can_capture(rat, ele) is True
    assert E.can_capture(ele, rat) is False


def test_water_land_no_capture():
    rat_w = _p(1, "rat", 1, 3)  # in water
    ele = _p(2, "elephant", 1, 2)  # on land next to water
    s = _state([rat_w, ele])
    # Rat in water cannot capture the elephant on land, and vice versa.
    assert (1, 2) not in _dests(s, rat_w)
    assert E.can_capture(ele, rat_w) is False


def test_trap_reduces_rank():
    # Player 2 elephant standing on a player-1 trap at (2,8) -> rank 0.
    ele = _p(2, "elephant", 2, 8)
    cat = _p(1, "cat", 2, 7)
    s = _state([ele, cat])
    assert E.effective_rank(ele) == 0
    assert E.can_capture(cat, ele) is True  # any piece can take a trapped foe


def test_cannot_enter_own_den():
    lion = _p(1, "lion", 3, 7)  # just above player 1's own den (3,8)
    s = _state([lion])
    assert (3, 8) not in _dests(s, lion)


def test_win_by_den():
    lion = _p(1, "lion", 3, 1)
    s = _state([lion, _p(2, "cat", 6, 6)], turn=1)
    ns, _cap = E.apply_move(s, 1, "1-lion", 3, 0)  # into player 2 den
    assert ns.winner == 1


def test_win_by_annihilation():
    wolf = _p(1, "wolf", 3, 3)
    cat = _p(2, "cat", 3, 4)
    s = _state([wolf, cat], turn=1)
    ns, cap = E.apply_move(s, 1, "1-wolf", 3, 4)
    assert cap is not None and ns.winner == 1


def test_illegal_move_rejected():
    s = E.initial_state()
    try:
        E.apply_move(s, 1, "1-lion", 3, 3)  # not reachable in one step
        assert False, "expected MoveError"
    except E.MoveError as e:
        assert e.code == "illegal_move"


def test_turn_alternates():
    s = E.initial_state()
    ns, _ = E.apply_move(s, 1, "1-rat", 0, 5)  # rat (0,6) -> (0,5)
    assert ns.turn == 2
    try:
        E.apply_move(ns, 1, "1-rat", 0, 4)
        assert False
    except E.MoveError as e:
        assert e.code == "not_your_turn"


def main() -> None:
    tests = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    for t in tests:
        t()
    print(f"OK: {len(tests)} engine tests passed.")


if __name__ == "__main__":
    main()
