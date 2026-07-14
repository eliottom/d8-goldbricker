# -*- coding: utf-8 -*-
"""Prove the numpy learning engine (jungle_np) agrees with the authoritative
rules mirror in ../server-py/engine.py, and that the vectorised move generator
agrees with the explicit-loop version.

Run: python3 test_equivalence.py
"""
from __future__ import annotations

import os
import random
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "server-py"))

import engine as E  # noqa: E402  (server-py/engine.py)
import jungle_np as J  # noqa: E402


def engine_to_planes(state: "E.GameState"):
    owner = np.zeros((J.ROWS, J.COLS), dtype=np.int8)
    rank = np.zeros((J.ROWS, J.COLS), dtype=np.int8)
    for p in state.pieces:
        if p.alive:
            owner[p.row, p.col] = p.owner
            rank[p.row, p.col] = p.rank
    return owner, rank


def move_set(moves):
    return {(m["pieceId"], m["toCol"], m["toRow"]) for m in moves}


def run_one_game(seed: int, max_plies: int = 220) -> int:
    rng = random.Random(seed)
    e_state = E.initial_state()
    j_state = J.initial_state()
    plies = 0
    while plies < max_plies:
        # Boards must be identical at every step.
        eo, er = engine_to_planes(e_state)
        assert np.array_equal(eo, j_state.owner), f"owner mismatch @seed {seed} ply {plies}"
        assert np.array_equal(er, j_state.rank), f"rank mismatch @seed {seed} ply {plies}"

        player = e_state.turn
        e_moves = move_set(E.all_legal_moves(e_state, player))
        j_moves = move_set(J.legal_moves(j_state, player))
        j_loop = move_set(J.legal_moves_loop(j_state, player))
        assert j_moves == j_loop, f"vec!=loop @seed {seed} ply {plies}: {j_moves ^ j_loop}"
        assert e_moves == j_moves, (
            f"engine!=numpy @seed {seed} ply {plies}: only-engine={e_moves - j_moves} "
            f"only-numpy={j_moves - e_moves}"
        )
        # Winner detection must agree too.
        assert E.compute_winner(e_state) == J.compute_winner(j_state)

        if not e_moves:
            break
        pid, tc, tr = rng.choice(sorted(e_moves))
        e_state, _cap = E.apply_move(e_state, player, pid, tc, tr)
        j_state = J.apply_move(j_state, player, pid, tc, tr)
        assert e_state.winner == j_state.winner, (
            f"winner mismatch @seed {seed} ply {plies}: {e_state.winner} vs {j_state.winner}"
        )
        plies += 1
        if e_state.winner:
            break
    return plies


def main() -> None:
    games = 60
    total = 0
    for seed in range(games):
        total += run_one_game(seed)
    print(f"OK: {games} random games, {total} plies cross-checked "
          f"(engine.py == jungle_np, vectorised == loop).")


if __name__ == "__main__":
    main()
