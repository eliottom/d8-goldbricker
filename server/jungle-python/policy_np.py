# -*- coding: utf-8 -*-
"""A small, readable heuristic policy used to drive self-play games for the
visualisations. Not a strong AI — just enough to produce interesting games.

It scores each candidate move with simple numpy-friendly features:
  * material swing (did we capture something?),
  * advancing our pieces toward the opponent's den.
"""
from __future__ import annotations

import random
from typing import Optional

import numpy as np

import jungle_np as J


def _den_cell(player: int):
    # The den we are trying to reach (opponent's den).
    return (0, 3) if player == 1 else (8, 3)


def evaluate(state: J.StateNP, player: int) -> float:
    opp = 2 if player == 1 else 1
    score = 5.0 * (J.material(state, player) - J.material(state, opp))
    # Encourage marching toward the enemy den.
    dr, dc = _den_cell(player)
    mine = np.argwhere(state.owner == player)
    for (r, c) in mine:
        dist = abs(int(r) - dr) + abs(int(c) - dc)
        score += (ROWS_COLS_SPAN - dist) * 0.15
    return score


ROWS_COLS_SPAN = J.ROWS + J.COLS


def choose_move(state: J.StateNP, player: int, rng: Optional[random.Random] = None):
    rng = rng or random
    moves = J.legal_moves(state, player)
    if not moves:
        return None
    best_score = None
    best = []
    for m in moves:
        nxt = J.apply_move(state, player, m["pieceId"], m["toCol"], m["toRow"])
        if nxt.winner == player:
            return m  # take an immediate win
        s = evaluate(nxt, player)
        if best_score is None or s > best_score:
            best_score = s
            best = [m]
        elif s == best_score:
            best.append(m)
    return rng.choice(best)
