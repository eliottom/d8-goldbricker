import { useCallback, useEffect, useRef, useState } from "react"
import {
	applyMove,
	chooseMove,
	initialState,
	type Difficulty,
	type GameState,
	type Player,
} from "@cell-wars/shared"

export interface LocalGame {
	state: GameState
	move: (pieceId: string, toCol: number, toRow: number) => void
	reset: () => void
	// In vs-AI mode this is the human's side; in 2P mode it is null.
	humanSide: Player | null
	thinking: boolean
}

export function useLocalGame(
	vsAI: boolean,
	difficulty: Difficulty = "normal",
	paused = false,
): LocalGame {
	const [state, setState] = useState<GameState>(() => initialState())
	const [thinking, setThinking] = useState(false)
	const humanSide: Player | null = vsAI ? 1 : null
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

	const move = useCallback((pieceId: string, toCol: number, toRow: number) => {
		setState((prev) => {
			const res = applyMove(prev, prev.turn, pieceId, toCol, toRow)
			return res.ok ? res.state : prev
		})
	}, [])

	const reset = useCallback(() => {
		setState(initialState())
		setThinking(false)
	}, [])

	// AI moves when it is the computer's turn.
	useEffect(() => {
		if (!vsAI || paused || state.winner || state.turn === humanSide) return
		setThinking(true)
		timer.current = setTimeout(() => {
			setState((prev) => {
				if (prev.winner || prev.turn === humanSide) return prev
				const mv = chooseMove(prev, prev.turn, difficulty)
				if (!mv) return prev
				const res = applyMove(prev, prev.turn, mv.pieceId, mv.toCol, mv.toRow)
				return res.ok ? res.state : prev
			})
			setThinking(false)
		}, 350)
		return () => {
			if (timer.current) clearTimeout(timer.current)
		}
	}, [vsAI, difficulty, humanSide, paused, state])

	return { state, move, reset, humanSide, thinking }
}
