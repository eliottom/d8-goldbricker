# -*- coding: utf-8 -*-
"""
Jungle Chess (Dou Shou Qi) rules engine, written the *Python-learning* way.

This module deliberately re-expresses the game using the same four core ideas
as the D8 Conway's Game of Life assignment:

  (1) Represent the board as 2D ``numpy.ndarray`` planes (dtype matters).
  (2) Look at neighbours with **vectorised** ``np.roll`` shifts instead of
      Python double loops.
  (3) Encode the movement / capture rules as **boolean-mask algebra**
      (`&`, `|`, `~`, `np.where`) applied to the whole board at once.
  (4) Keep everything array-shaped so it is trivial to visualise with
      matplotlib (see ``visualize.py``).

The one honestly non-vectorisable case is the Lion/Tiger river jump (a
variable-length scan), so it is handled with a tiny explicit loop and clearly
marked. Everything else is pure array math.

Board arrays are indexed ``[row, col]`` with row 0 = top (player 2 / red) and
row 8 = bottom (player 1 / blue). This matches ``server-py/engine.py`` so the
two can be cross-checked (see ``test_equivalence.py``).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import List, Tuple

import numpy as np

COLS = 7
ROWS = 9

# rank <-> animal is a bijection, so a single (owner, rank) pair fully
# identifies a piece; we never need per-piece objects.
RANK_OF = {
    "elephant": 8,
    "lion": 7,
    "tiger": 6,
    "leopard": 5,
    "wolf": 4,
    "dog": 3,
    "cat": 2,
    "rat": 1,
}
ANIMAL_OF = {v: k for k, v in RANK_OF.items()}
EMOJI_OF = {
    "elephant": "\U0001F418",
    "lion": "\U0001F981",
    "tiger": "\U0001F42F",
    "leopard": "\U0001F406",
    "wolf": "\U0001F43A",
    "dog": "\U0001F415",
    "cat": "\U0001F431",
    "rat": "\U0001F42D",
}

# Player 1 (bottom) standard layout: (animal, col, row)
P1_LAYOUT = [
    ("lion", 0, 8),
    ("tiger", 6, 8),
    ("dog", 1, 7),
    ("cat", 5, 7),
    ("rat", 0, 6),
    ("leopard", 2, 6),
    ("wolf", 4, 6),
    ("elephant", 6, 6),
]

# Four orthogonal directions as (d_row, d_col).
DIRS: List[Tuple[int, int]] = [(-1, 0), (1, 0), (0, -1), (0, 1)]


# --------------------------------------------------------------------------
# Core idea (1): static terrain as 2D boolean ``np.ndarray`` masks.
# --------------------------------------------------------------------------
def _make_terrain():
    water = np.zeros((ROWS, COLS), dtype=bool)
    for r in (3, 4, 5):
        for c in (1, 2, 4, 5):
            water[r, c] = True
    den1 = np.zeros((ROWS, COLS), dtype=bool)
    den2 = np.zeros((ROWS, COLS), dtype=bool)
    den1[8, 3] = True  # player 1's own den (bottom)
    den2[0, 3] = True  # player 2's own den (top)
    trap1 = np.zeros((ROWS, COLS), dtype=bool)  # traps around player 1's den
    trap2 = np.zeros((ROWS, COLS), dtype=bool)  # traps around player 2's den
    for (r, c) in ((8, 2), (8, 4), (7, 3)):
        trap1[r, c] = True
    for (r, c) in ((0, 2), (0, 4), (1, 3)):
        trap2[r, c] = True
    return water, den1, den2, trap1, trap2


WATER, DEN1, DEN2, TRAP1, TRAP2 = _make_terrain()
# The den a player is trying to INVADE (the opponent's den).
ENEMY_DEN = {1: DEN2, 2: DEN1}
# A player's OWN den (may never be entered).
OWN_DEN = {1: DEN1, 2: DEN2}


@dataclass
class StateNP:
    """Board state as numpy planes. ``owner`` in {0,1,2}, ``rank`` in {0,1..8}."""

    owner: np.ndarray  # int8 (ROWS, COLS)
    rank: np.ndarray  # int8 (ROWS, COLS)
    turn: int = 1
    winner: int = 0
    move_count: int = 0

    def clone(self) -> "StateNP":
        return StateNP(
            owner=self.owner.copy(),
            rank=self.rank.copy(),
            turn=self.turn,
            winner=self.winner,
            move_count=self.move_count,
        )


def initial_state() -> StateNP:
    owner = np.zeros((ROWS, COLS), dtype=np.int8)
    rank = np.zeros((ROWS, COLS), dtype=np.int8)
    for animal, col, row in P1_LAYOUT:
        rk = RANK_OF[animal]
        owner[row, col] = 1
        rank[row, col] = rk
        # Player 2 mirrors by 180-degree rotation: (c, r) -> (6-c, 8-r).
        owner[ROWS - 1 - row, COLS - 1 - col] = 2
        rank[ROWS - 1 - row, COLS - 1 - col] = rk
    return StateNP(owner=owner, rank=rank, turn=1, winner=0, move_count=0)


# --------------------------------------------------------------------------
# Core idea (2): the vectorised "look at the neighbour" primitive.
# ``shift(a, dr, dc)[r, c] == a[r - dr, c - dc]`` with out-of-board = 0.
# This is exactly the np.roll trick used to count Game-of-Life neighbours,
# except here we shift whole board planes to align a source cell with its
# candidate destination cell.
# --------------------------------------------------------------------------
def shift(a: np.ndarray, dr: int, dc: int) -> np.ndarray:
    rolled = np.roll(a, shift=(dr, dc), axis=(0, 1))
    # Zero out the wrapped-around edge so the board has hard walls.
    if dr > 0:
        rolled[:dr, :] = 0
    elif dr < 0:
        rolled[dr:, :] = 0
    if dc > 0:
        rolled[:, :dc] = 0
    elif dc < 0:
        rolled[:, dc:] = 0
    return rolled


def effective_rank_plane(owner: np.ndarray, rank: np.ndarray) -> np.ndarray:
    """Core idea (3): a piece on an ENEMY trap is reduced to rank 0.
    Computed for the whole board with boolean masks."""
    trapped = ((owner == 1) & TRAP2) | ((owner == 2) & TRAP1)
    return np.where(trapped, np.int8(0), rank)


def _capture_ok_plane(
    src_water: np.ndarray,
    src_rank: np.ndarray,
    tgt_water: np.ndarray,
    tgt_rank: np.ndarray,
    tgt_eff: np.ndarray,
) -> np.ndarray:
    """Boolean mask: can an attacker coming from a source cell capture the
    defender currently on the target cell? Pure array algebra, mirrors
    engine.can_capture cell-by-cell."""
    both_water = src_water & tgt_water
    land_combat = (~src_water) & (~tgt_water)
    rat_beats_ele = (src_rank == 1) & (tgt_rank == 8)
    ele_vs_rat = (src_rank == 8) & (tgt_rank == 1)
    normal = (~ele_vs_rat) & (src_rank >= tgt_eff)
    land_capture = (tgt_eff == 0) | rat_beats_ele | normal
    # water-vs-land (XOR) can never capture -> excluded automatically.
    return both_water | (land_combat & land_capture)


def step_move_targets(state: StateNP, player: int) -> np.ndarray:
    """Return a boolean (ROWS, COLS, 4) tensor: ``[r, c, k]`` is True when the
    player has a piece that can make a single orthogonal step in direction
    ``DIRS[k]`` and land on cell ``(r, c)``. Fully vectorised.

    (Lion/Tiger river *jumps* are added separately by ``legal_moves``.)
    """
    owner, rank = state.owner, state.rank
    tgt_eff = effective_rank_plane(owner, rank)
    empty_t = owner == 0
    enemy_t = (owner != 0) & (owner != player)
    out = np.zeros((ROWS, COLS, len(DIRS)), dtype=bool)

    for k, (dr, dc) in enumerate(DIRS):
        # Bring the SOURCE cell's data onto the TARGET cell via a shift.
        src_owner = shift(owner, dr, dc)
        src_rank = shift(rank, dr, dc)
        src_water = shift(WATER.astype(np.int8), dr, dc).astype(bool)
        src_is_mine = src_owner == player
        src_is_rat = src_is_mine & (src_rank == 1)

        # Only the rat may STEP into water; other animals cross via jumps.
        terrain_ok = (~WATER) | src_is_rat
        not_own_den = ~OWN_DEN[player]

        can_take = _capture_ok_plane(src_water, src_rank, WATER, rank, tgt_eff)
        occ_ok = empty_t | (enemy_t & can_take)

        out[:, :, k] = src_is_mine & terrain_ok & not_own_den & occ_ok
    return out


def _jump_moves(state: StateNP, player: int) -> List[Tuple[int, int, int, int]]:
    """Lion/Tiger jumps over a river. This is the one variable-length scan that
    does not vectorise cleanly, so we loop over the (at most two) jumpers.
    Returns list of (from_r, from_c, to_r, to_c)."""
    owner, rank = state.owner, state.rank
    moves: List[Tuple[int, int, int, int]] = []
    jumpers = np.argwhere((owner == player) & ((rank == 6) | (rank == 7)))
    for (fr, fc) in jumpers:
        fr, fc = int(fr), int(fc)
        for dr, dc in DIRS:
            nr, nc = fr + dr, fc + dc
            if not (0 <= nr < ROWS and 0 <= nc < COLS):
                continue
            if not WATER[nr, nc]:
                continue  # only jump when the adjacent cell is water
            r, c, blocked = nr, nc, False
            while 0 <= r < ROWS and 0 <= c < COLS and WATER[r, c]:
                if owner[r, c] != 0:  # any piece (a rat) blocks the jump
                    blocked = True
                    break
                r += dr
                c += dc
            if blocked:
                continue
            if 0 <= r < ROWS and 0 <= c < COLS and _land_ok_for_jump(state, player, rank[fr, fc], r, c):
                moves.append((fr, fc, r, c))
    return moves


def _land_ok_for_jump(state: StateNP, player: int, att_rank: int, r: int, c: int) -> bool:
    if OWN_DEN[player][r, c]:
        return False
    occ = state.owner[r, c]
    if occ == 0:
        return True
    if occ == player:
        return False
    tgt_eff = int(effective_rank_plane(state.owner, state.rank)[r, c])
    if tgt_eff == 0:
        return True
    return int(att_rank) >= tgt_eff


def legal_moves(state: StateNP, player: int) -> List[dict]:
    """All legal moves for ``player`` as dicts compatible with engine.py:
    ``{pieceId, toCol, toRow}``. Uses the vectorised step tensor plus jumps."""
    if state.winner:
        return []
    moves: List[dict] = []
    tensor = step_move_targets(state, player)
    # Decode the boolean tensor back into concrete moves.
    for k, (dr, dc) in enumerate(DIRS):
        for (tr, tc) in np.argwhere(tensor[:, :, k]):
            tr, tc = int(tr), int(tc)
            fr, fc = tr - dr, tc - dc
            rk = int(state.rank[fr, fc])
            moves.append(
                {"pieceId": f"{player}-{ANIMAL_OF[rk]}", "toCol": tc, "toRow": tr}
            )
    for (fr, fc, tr, tc) in _jump_moves(state, player):
        rk = int(state.rank[fr, fc])
        moves.append({"pieceId": f"{player}-{ANIMAL_OF[rk]}", "toCol": tc, "toRow": tr})
    return moves


def has_any_legal_move(state: StateNP, player: int) -> bool:
    if step_move_targets(state, player).any():
        return True
    return len(_jump_moves(state, player)) > 0


def compute_winner(state: StateNP) -> int:
    owner = state.owner
    if ((owner == 1) & DEN2).any():
        return 1  # player 1 invaded player 2's den
    if ((owner == 2) & DEN1).any():
        return 2
    if int((owner == 2).sum()) == 0:
        return 1  # annihilation
    if int((owner == 1).sum()) == 0:
        return 2
    return 0


class MoveError(Exception):
    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


def apply_move(state: StateNP, player: int, piece_id: str, to_col: int, to_row: int) -> StateNP:
    """Return a NEW state after applying the move, or raise ``MoveError``.
    ``piece_id`` is ``"{owner}-{animal}"`` to match engine.py."""
    if state.winner:
        raise MoveError("game_over")
    if state.turn != player:
        raise MoveError("not_your_turn")
    try:
        owner_str, animal = piece_id.split("-", 1)
        pid_owner = int(owner_str)
        want_rank = RANK_OF[animal]
    except Exception:
        raise MoveError("bad_piece")
    if pid_owner != player:
        raise MoveError("bad_piece")
    src = np.argwhere((state.owner == player) & (state.rank == want_rank))
    if len(src) != 1:
        raise MoveError("bad_piece")
    fr, fc = int(src[0][0]), int(src[0][1])
    legal = any(
        m["pieceId"] == piece_id and m["toCol"] == to_col and m["toRow"] == to_row
        for m in legal_moves(state, player)
    )
    if not legal:
        raise MoveError("illegal_move")

    nxt = state.clone()
    # Capture (if any) then move: boolean assignment on the planes.
    nxt.owner[to_row, to_col] = player
    nxt.rank[to_row, to_col] = state.rank[fr, fc]
    nxt.owner[fr, fc] = 0
    nxt.rank[fr, fc] = 0
    nxt.move_count += 1
    nxt.winner = compute_winner(nxt)
    nxt.turn = 2 if player == 1 else 1
    if not nxt.winner and not has_any_legal_move(nxt, nxt.turn):
        nxt.winner = player
    return nxt


# --------------------------------------------------------------------------
# Teaching contrast: the SAME move generation written as an explicit Python
# double loop (like count_neighbors_loop in the GoL assignment). Slower and
# more verbose; used only by the tests to prove the vectorised version agrees.
# --------------------------------------------------------------------------
def legal_moves_loop(state: StateNP, player: int) -> List[dict]:
    if state.winner:
        return []
    owner, rank = state.owner, state.rank

    def is_water(c, r):
        return bool(WATER[r, c])

    def eff_rank(c, r):
        o = owner[r, c]
        trapped = (TRAP2[r, c] and o == 1) or (TRAP1[r, c] and o == 2)
        return 0 if trapped else int(rank[r, c])

    def can_capture(ac, ar, dc_, dr_):
        aw, dw = is_water(ac, ar), is_water(dc_, dr_)
        if aw != dw:
            return False
        if aw and dw:
            return True
        de = eff_rank(dc_, dr_)
        if de == 0:
            return True
        arank, drank = int(rank[ar, ac]), int(rank[dr_, dc_])
        if arank == 1 and drank == 8:
            return True
        if arank == 8 and drank == 1:
            return False
        return arank >= de

    def can_land(c, r, pc, pr):
        if not (0 <= c < COLS and 0 <= r < ROWS):
            return False
        if OWN_DEN[player][r, c]:
            return False
        o = owner[r, c]
        if o == 0:
            return True
        if o == player:
            return False
        return can_capture(pc, pr, c, r)

    moves = []
    for pr in range(ROWS):
        for pc in range(COLS):
            if owner[pr, pc] != player:
                continue
            rk = int(rank[pr, pc])
            is_jumper = rk in (6, 7)
            for dr, dc in DIRS:
                nc, nr = pc + dc, pr + dr
                if not (0 <= nc < COLS and 0 <= nr < ROWS):
                    continue
                if is_water(nc, nr):
                    if rk == 1:
                        if can_land(nc, nr, pc, pr):
                            moves.append({"pieceId": f"{player}-{ANIMAL_OF[rk]}", "toCol": nc, "toRow": nr})
                    elif is_jumper:
                        c, r, blocked = nc, nr, False
                        while 0 <= c < COLS and 0 <= r < ROWS and is_water(c, r):
                            if owner[r, c] != 0:
                                blocked = True
                                break
                            c += dc
                            r += dr
                        if not blocked and can_land(c, r, pc, pr):
                            moves.append({"pieceId": f"{player}-{ANIMAL_OF[rk]}", "toCol": c, "toRow": r})
                    continue
                if can_land(nc, nr, pc, pr):
                    moves.append({"pieceId": f"{player}-{ANIMAL_OF[rk]}", "toCol": nc, "toRow": nr})
    return moves


def material(state: StateNP, player: int) -> int:
    """Total rank points still on the board for a player (for charts)."""
    return int(state.rank[state.owner == player].sum())
