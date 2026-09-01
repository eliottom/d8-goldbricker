# -*- coding: utf-8 -*-
"""
Jungle Chess (Dou Shou Qi) rules engine — Python mirror of
packages/shared/src/jungle.ts. Pure, unit-testable, no I/O.

Coordinates: col 0..6 (x), row 0..8 (y). row 0 = top (player 2 / red),
row 8 = bottom (player 1 / blue). Player 1 den at (3, 8); player 2 den at (3, 0).
"""
from __future__ import annotations

from dataclasses import dataclass, replace
from typing import List, Optional, Tuple

COLS = 7
ROWS = 9

# animal -> rank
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

DIRS = [(1, 0), (-1, 0), (0, 1), (0, -1)]


@dataclass
class Piece:
    id: str
    owner: int  # 1 or 2
    animal: str
    rank: int
    col: int
    row: int
    alive: bool = True

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "owner": self.owner,
            "animal": self.animal,
            "rank": self.rank,
            "col": self.col,
            "row": self.row,
            "alive": self.alive,
        }


@dataclass
class GameState:
    pieces: List[Piece]
    turn: int = 1
    winner: int = 0
    move_count: int = 0

    def clone(self) -> "GameState":
        return GameState(
            pieces=[replace(p) for p in self.pieces],
            turn=self.turn,
            winner=self.winner,
            move_count=self.move_count,
        )


# ---- Terrain -------------------------------------------------------------

def in_bounds(c: int, r: int) -> bool:
    return 0 <= c < COLS and 0 <= r < ROWS


def is_water(c: int, r: int) -> bool:
    return c in (1, 2, 4, 5) and r in (3, 4, 5)


def den_owner(c: int, r: int) -> int:
    if c == 3 and r == 8:
        return 1
    if c == 3 and r == 0:
        return 2
    return 0


def trap_owner(c: int, r: int) -> int:
    if (c == 2 and r == 8) or (c == 4 and r == 8) or (c == 3 and r == 7):
        return 1
    if (c == 2 and r == 0) or (c == 4 and r == 0) or (c == 3 and r == 1):
        return 2
    return 0


def terrain_kind(c: int, r: int) -> str:
    if den_owner(c, r):
        return "den"
    if trap_owner(c, r):
        return "trap"
    if is_water(c, r):
        return "water"
    return "land"


# ---- Setup ---------------------------------------------------------------

def initial_pieces() -> List[Piece]:
    pieces: List[Piece] = []
    for animal, col, row in P1_LAYOUT:
        pieces.append(Piece(f"1-{animal}", 1, animal, RANK_OF[animal], col, row))
        pieces.append(
            Piece(
                f"2-{animal}",
                2,
                animal,
                RANK_OF[animal],
                COLS - 1 - col,
                ROWS - 1 - row,
            )
        )
    return pieces


def initial_state() -> GameState:
    return GameState(pieces=initial_pieces(), turn=1, winner=0, move_count=0)


# ---- Lookups -------------------------------------------------------------

def piece_at(pieces: List[Piece], c: int, r: int) -> Optional[Piece]:
    for p in pieces:
        if p.alive and p.col == c and p.row == r:
            return p
    return None


def piece_by_id(pieces: List[Piece], pid: str) -> Optional[Piece]:
    for p in pieces:
        if p.id == pid:
            return p
    return None


def effective_rank(p: Piece) -> int:
    owner = trap_owner(p.col, p.row)
    if owner and owner != p.owner:
        return 0
    return p.rank


# ---- Capture -------------------------------------------------------------

def can_capture(attacker: Piece, defender: Piece) -> bool:
    if attacker.owner == defender.owner:
        return False
    aw = is_water(attacker.col, attacker.row)
    dw = is_water(defender.col, defender.row)
    if aw != dw:
        return False
    if aw and dw:
        return True
    d_eff = effective_rank(defender)
    if d_eff == 0:
        return True
    if attacker.animal == "rat" and defender.animal == "elephant":
        return True
    if attacker.animal == "elephant" and defender.animal == "rat":
        return False
    return attacker.rank >= d_eff


# ---- Move generation -----------------------------------------------------

def _can_land_on(piece: Piece, pieces: List[Piece], c: int, r: int) -> bool:
    if not in_bounds(c, r):
        return False
    if den_owner(c, r) == piece.owner:
        return False
    occ = piece_at(pieces, c, r)
    if occ is None:
        return True
    if occ.owner == piece.owner:
        return False
    return can_capture(piece, occ)


def legal_destinations(state: GameState, piece: Piece) -> List[Tuple[int, int]]:
    if not piece.alive:
        return []
    out: List[Tuple[int, int]] = []
    pieces = state.pieces
    is_jumper = piece.animal in ("lion", "tiger")
    for dc, dr in DIRS:
        nc, nr = piece.col + dc, piece.row + dr
        if not in_bounds(nc, nr):
            continue
        if is_water(nc, nr):
            if piece.animal == "rat":
                if _can_land_on(piece, pieces, nc, nr):
                    out.append((nc, nr))
            elif is_jumper:
                c, r = nc, nr
                blocked = False
                while in_bounds(c, r) and is_water(c, r):
                    if piece_at(pieces, c, r) is not None:
                        blocked = True
                        break
                    c += dc
                    r += dr
                if blocked:
                    continue
                if _can_land_on(piece, pieces, c, r):
                    out.append((c, r))
            continue
        if _can_land_on(piece, pieces, nc, nr):
            out.append((nc, nr))
    return out


def all_legal_moves(state: GameState, player: int) -> List[dict]:
    moves: List[dict] = []
    for p in state.pieces:
        if not p.alive or p.owner != player:
            continue
        for (c, r) in legal_destinations(state, p):
            cap = piece_at(state.pieces, c, r)
            moves.append(
                {
                    "pieceId": p.id,
                    "toCol": c,
                    "toRow": r,
                    "captureId": cap.id if cap else None,
                }
            )
    return moves


def has_any_legal_move(state: GameState, player: int) -> bool:
    for p in state.pieces:
        if not p.alive or p.owner != player:
            continue
        if legal_destinations(state, p):
            return True
    return False


# ---- Applying moves ------------------------------------------------------

def compute_winner(state: GameState) -> int:
    p1alive = 0
    p2alive = 0
    for p in state.pieces:
        if not p.alive:
            continue
        if p.owner == 1:
            p1alive += 1
        else:
            p2alive += 1
        den = den_owner(p.col, p.row)
        if den and den != p.owner:
            return p.owner
    if p2alive == 0:
        return 1
    if p1alive == 0:
        return 2
    return 0


class MoveError(Exception):
    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


def apply_move(state: GameState, player: int, piece_id: str, to_col: int, to_row: int):
    """Return (new_state, captured_piece_or_None). Raises MoveError on illegal input."""
    if state.winner:
        raise MoveError("game_over")
    if state.turn != player:
        raise MoveError("not_your_turn")
    piece = piece_by_id(state.pieces, piece_id)
    if piece is None or not piece.alive or piece.owner != player:
        raise MoveError("bad_piece")
    if (to_col, to_row) not in legal_destinations(state, piece):
        raise MoveError("illegal_move")

    nxt = state.clone()
    mover = piece_by_id(nxt.pieces, piece_id)
    target = piece_at(nxt.pieces, to_col, to_row)
    captured = None
    if target is not None and target.owner != player:
        target.alive = False
        captured = target
    mover.col = to_col
    mover.row = to_row
    nxt.move_count += 1
    nxt.winner = compute_winner(nxt)
    nxt.turn = 2 if player == 1 else 1
    if not nxt.winner and not has_any_legal_move(nxt, nxt.turn):
        nxt.winner = player
    return nxt, captured
