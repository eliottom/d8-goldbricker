// A negamax + alpha-beta AI for Jungle Chess.
import {
	allLegalMoves,
	applyMove,
	cloneState,
	computeWinner,
	effectiveRank,
	denOwner,
	COLS,
	ROWS,
	type GameState,
	type Move,
	type Player,
} from "./jungle"

export type Difficulty = "easy" | "normal"

const WIN = 1_000_000

function other(p: Player): Player {
	return p === 1 ? 2 : 1
}

function enemyDen(player: Player): { col: number; row: number } {
	return player === 1 ? { col: 3, row: 0 } : { col: 3, row: 8 }
}

// Positive score = good for `forPlayer`.
export function evaluate(state: GameState, forPlayer: Player): number {
	const winner = computeWinner(state)
	if (winner === forPlayer) return WIN
	if (winner && winner !== forPlayer) return -WIN
	let score = 0
	const den = { 1: enemyDen(1), 2: enemyDen(2) }
	for (const p of state.pieces) {
		if (!p.alive) continue
		const mat = 100 + effectiveRank(p) * 40
		const target = den[p.owner]
		const dist = Math.abs(p.col - target.col) + Math.abs(p.row - target.row)
		const advance = (COLS + ROWS - dist) * 2
		const val = mat + advance
		score += p.owner === forPlayer ? val : -val
	}
	return score
}

function shuffle<T>(arr: T[]): T[] {
	for (let i = arr.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1))
		;[arr[i], arr[j]] = [arr[j], arr[i]]
	}
	return arr
}

function negamax(
	state: GameState,
	player: Player,
	depth: number,
	alpha: number,
	beta: number,
): number {
	if (depth === 0 || state.winner) {
		return evaluate(state, player)
	}
	const moves = allLegalMoves(state, player)
	if (moves.length === 0) return -WIN
	let best = -Infinity
	for (const m of moves) {
		const res = applyMove(state, player, m.pieceId, m.toCol, m.toRow)
		if (!res.ok) continue
		const score = -negamax(res.state, other(player), depth - 1, -beta, -alpha)
		if (score > best) best = score
		if (best > alpha) alpha = best
		if (alpha >= beta) break
	}
	return best
}

export function chooseMove(
	state: GameState,
	player: Player,
	difficulty: Difficulty = "normal",
): Move | null {
	const moves = shuffle(allLegalMoves(state, player))
	if (moves.length === 0) return null
	const depth = difficulty === "easy" ? 1 : 3
	let bestMove: Move | null = null
	let bestScore = -Infinity
	let alpha = -Infinity
	const beta = Infinity
	for (const m of moves) {
		const res = applyMove(state, player, m.pieceId, m.toCol, m.toRow)
		if (!res.ok) continue
		const score = -negamax(res.state, other(player), depth - 1, -beta, -alpha)
		if (score > bestScore) {
			bestScore = score
			bestMove = m
		}
		if (score > alpha) alpha = score
	}
	return bestMove ?? moves[0]
}

// Keep cloneState referenced for consumers that import it via the bot module.
export { cloneState }
