// Jungle Chess (Dou Shou Qi) rules engine — the single source of truth used by
// the frontend client. server/engine.py is a line-for-line mirror of this file.
//
// Coordinates: col 0..6 (x), row 0..8 (y). row 0 = top (player 2 / red),
// row 8 = bottom (player 1 / blue). Player 1 den (3,8); player 2 den (3,0).

export const COLS = 7
export const ROWS = 9

export type Player = 1 | 2
export type Animal =
	| "elephant"
	| "lion"
	| "tiger"
	| "leopard"
	| "wolf"
	| "dog"
	| "cat"
	| "rat"

export const RANK_OF: Record<Animal, number> = {
	elephant: 8,
	lion: 7,
	tiger: 6,
	leopard: 5,
	wolf: 4,
	dog: 3,
	cat: 2,
	rat: 1,
}

export const EMOJI_OF: Record<Animal, string> = {
	elephant: "\u{1F418}",
	lion: "\u{1F981}",
	tiger: "\u{1F42F}",
	leopard: "\u{1F406}",
	wolf: "\u{1F43A}",
	dog: "\u{1F415}",
	cat: "\u{1F431}",
	rat: "\u{1F42D}",
}

export const ANIMALS: Array<{ animal: Animal; rank: number; emoji: string }> = (
	Object.keys(RANK_OF) as Animal[]
).map((animal) => ({ animal, rank: RANK_OF[animal], emoji: EMOJI_OF[animal] }))

export interface Piece {
	id: string
	owner: Player
	animal: Animal
	rank: number
	col: number
	row: number
	alive: boolean
}

export interface GameState {
	pieces: Piece[]
	turn: Player
	winner: Player | 0
	moveCount: number
}

export interface Move {
	pieceId: string
	fromCol: number
	fromRow: number
	toCol: number
	toRow: number
	captureId?: string
}

export interface MoveResult {
	ok: boolean
	error?: string
	state: GameState
	captured?: Piece
}

const P1_LAYOUT: Array<[Animal, number, number]> = [
	["lion", 0, 8],
	["tiger", 6, 8],
	["dog", 1, 7],
	["cat", 5, 7],
	["rat", 0, 6],
	["leopard", 2, 6],
	["wolf", 4, 6],
	["elephant", 6, 6],
]

const DIRS: Array<[number, number]> = [
	[0, 1],
	[0, -1],
	[1, 0],
	[-1, 0],
]

// ---- Terrain -------------------------------------------------------------
export function inBounds(c: number, r: number): boolean {
	return c >= 0 && c < COLS && r >= 0 && r < ROWS
}

export function isWater(c: number, r: number): boolean {
	return (c === 1 || c === 2 || c === 4 || c === 5) && (r === 3 || r === 4 || r === 5)
}

export function denOwner(c: number, r: number): Player | 0 {
	if (c === 3 && r === 8) return 1
	if (c === 3 && r === 0) return 2
	return 0
}

export function trapOwner(c: number, r: number): Player | 0 {
	if ((c === 2 && r === 8) || (c === 4 && r === 8) || (c === 3 && r === 7)) return 1
	if ((c === 2 && r === 0) || (c === 4 && r === 0) || (c === 3 && r === 1)) return 2
	return 0
}

export type TerrainKind = "den" | "trap" | "water" | "land"
export function terrainKind(c: number, r: number): TerrainKind {
	if (denOwner(c, r)) return "den"
	if (trapOwner(c, r)) return "trap"
	if (isWater(c, r)) return "water"
	return "land"
}

// ---- Setup ---------------------------------------------------------------
export function initialPieces(): Piece[] {
	const pieces: Piece[] = []
	for (const [animal, col, row] of P1_LAYOUT) {
		pieces.push({ id: `1-${animal}`, owner: 1, animal, rank: RANK_OF[animal], col, row, alive: true })
		pieces.push({
			id: `2-${animal}`,
			owner: 2,
			animal,
			rank: RANK_OF[animal],
			col: COLS - 1 - col,
			row: ROWS - 1 - row,
			alive: true,
		})
	}
	return pieces
}

export function initialState(): GameState {
	return { pieces: initialPieces(), turn: 1, winner: 0, moveCount: 0 }
}

export function cloneState(state: GameState): GameState {
	return {
		pieces: state.pieces.map((p) => ({ ...p })),
		turn: state.turn,
		winner: state.winner,
		moveCount: state.moveCount,
	}
}

// ---- Lookups -------------------------------------------------------------
export function pieceAt(pieces: Piece[], c: number, r: number): Piece | undefined {
	return pieces.find((p) => p.alive && p.col === c && p.row === r)
}

export function pieceById(pieces: Piece[], id: string): Piece | undefined {
	return pieces.find((p) => p.id === id)
}

export function effectiveRank(p: Piece): number {
	const owner = trapOwner(p.col, p.row)
	if (owner && owner !== p.owner) return 0
	return p.rank
}

// ---- Capture -------------------------------------------------------------
export function canCapture(attacker: Piece, defender: Piece): boolean {
	if (attacker.owner === defender.owner) return false
	const aw = isWater(attacker.col, attacker.row)
	const dw = isWater(defender.col, defender.row)
	if (aw !== dw) return false
	if (aw && dw) return true
	const dEff = effectiveRank(defender)
	if (dEff === 0) return true
	if (attacker.animal === "rat" && defender.animal === "elephant") return true
	if (attacker.animal === "elephant" && defender.animal === "rat") return false
	return attacker.rank >= dEff
}

// ---- Move generation -----------------------------------------------------
function canLandOn(piece: Piece, pieces: Piece[], c: number, r: number): boolean {
	if (!inBounds(c, r)) return false
	if (denOwner(c, r) === piece.owner) return false
	const occ = pieceAt(pieces, c, r)
	if (!occ) return true
	if (occ.owner === piece.owner) return false
	return canCapture(piece, occ)
}

export function legalDestinations(state: GameState, piece: Piece): Array<{ col: number; row: number }> {
	if (!piece.alive) return []
	const out: Array<{ col: number; row: number }> = []
	const pieces = state.pieces
	const isJumper = piece.animal === "lion" || piece.animal === "tiger"
	for (const [dc, dr] of DIRS) {
		const nc = piece.col + dc
		const nr = piece.row + dr
		if (!inBounds(nc, nr)) continue
		if (isWater(nc, nr)) {
			if (piece.animal === "rat") {
				if (canLandOn(piece, pieces, nc, nr)) out.push({ col: nc, row: nr })
			} else if (isJumper) {
				let c = nc
				let r = nr
				let blocked = false
				while (inBounds(c, r) && isWater(c, r)) {
					if (pieceAt(pieces, c, r)) {
						blocked = true
						break
					}
					c += dc
					r += dr
				}
				if (blocked) continue
				if (canLandOn(piece, pieces, c, r)) out.push({ col: c, row: r })
			}
			continue
		}
		if (canLandOn(piece, pieces, nc, nr)) out.push({ col: nc, row: nr })
	}
	return out
}

export function allLegalMoves(state: GameState, player: Player): Move[] {
	const moves: Move[] = []
	for (const p of state.pieces) {
		if (!p.alive || p.owner !== player) continue
		for (const d of legalDestinations(state, p)) {
			const cap = pieceAt(state.pieces, d.col, d.row)
			moves.push({
				pieceId: p.id,
				fromCol: p.col,
				fromRow: p.row,
				toCol: d.col,
				toRow: d.row,
				captureId: cap?.id,
			})
		}
	}
	return moves
}

export function hasAnyLegalMove(state: GameState, player: Player): boolean {
	return state.pieces.some(
		(p) => p.alive && p.owner === player && legalDestinations(state, p).length > 0,
	)
}

// ---- Applying moves ------------------------------------------------------
export function computeWinner(state: GameState): Player | 0 {
	let p1 = 0
	let p2 = 0
	for (const p of state.pieces) {
		if (!p.alive) continue
		if (p.owner === 1) p1++
		else p2++
		const den = denOwner(p.col, p.row)
		if (den && den !== p.owner) return p.owner
	}
	if (p2 === 0) return 1
	if (p1 === 0) return 2
	return 0
}

export function applyMove(
	state: GameState,
	player: Player,
	pieceId: string,
	toCol: number,
	toRow: number,
): MoveResult {
	if (state.winner) return { ok: false, error: "game_over", state }
	if (state.turn !== player) return { ok: false, error: "not_your_turn", state }
	const piece = pieceById(state.pieces, pieceId)
	if (!piece || !piece.alive || piece.owner !== player)
		return { ok: false, error: "bad_piece", state }
	const legal = legalDestinations(state, piece).some((d) => d.col === toCol && d.row === toRow)
	if (!legal) return { ok: false, error: "illegal_move", state }

	const next = cloneState(state)
	const mover = pieceById(next.pieces, pieceId)!
	const captured = pieceAt(next.pieces, toCol, toRow)
	if (captured) captured.alive = false
	mover.col = toCol
	mover.row = toRow
	next.moveCount += 1
	next.winner = computeWinner(next)
	next.turn = player === 1 ? 2 : 1
	if (!next.winner && !hasAnyLegalMove(next, next.turn)) next.winner = player
	return { ok: true, state: next, captured: captured ?? undefined }
}
