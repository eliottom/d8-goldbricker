import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
	legalDestinations,
	pieceAt,
	pieceById,
	type Player,
} from "@cell-wars/shared"
import { useI18n } from "../i18n"
import { useLocalGame } from "../game/useLocalGame"
import { useRoom } from "../net/useRoom"
import { playCapture, playLose, playWin } from "../game/sounds"
import Board, { type Coord } from "./Board"
import Board3D from "./Board3D"
import Hud from "./Hud"
import type { GameConfig } from "./Menu"

interface GameScreenProps {
	config: GameConfig
	onBack: () => void
}

export default function GameScreen({ config, onBack }: GameScreenProps) {
	const { t } = useI18n()
	const online = config.mode === "online"
	const vsAI = config.mode === "ai"

	const local = useLocalGame(vsAI, config.difficulty)
	const room = useRoom(config.room, config.name, online)

	const state = online ? room.state : local.state
	const [selected, setSelected] = useState<Coord | null>(null)
	const [view, setView] = useState<"2d" | "3d">("2d")

	// Which side may the human control right now?
	const mySide: Player | null = online ? room.slot : vsAI ? local.humanSide : state.turn
	const flip = online && room.slot === 2

	const legal = useMemo<Coord[]>(() => {
		if (!selected) return []
		const p = pieceAt(state.pieces, selected.col, selected.row)
		if (!p) return []
		return legalDestinations(state, p)
	}, [selected, state])

	const canControl =
		!state.winner &&
		(online ? room.phase === "play" && room.slot === state.turn : state.turn === mySide || !vsAI)

	// Movement hints: when it's your move and nothing is picked yet, highlight
	// every one of your pieces that has at least one legal move.
	const movable = useMemo<Coord[]>(() => {
		if (selected || !canControl || state.winner) return []
		const out: Coord[] = []
		for (const p of state.pieces) {
			if (p.alive && p.owner === state.turn && legalDestinations(state, p).length > 0) {
				out.push({ col: p.col, row: p.row })
			}
		}
		return out
	}, [selected, canControl, state])

	const hintText = useMemo<string | null>(() => {
		if (state.winner || !canControl) return null
		return selected ? t("hintSelected") : t("hint")
	}, [state.winner, canControl, selected, t])

	const onCell = useCallback(
		(col: number, row: number) => {
			if (!canControl) return
			const target = pieceAt(state.pieces, col, row)
			if (selected) {
				const moving = pieceAt(state.pieces, selected.col, selected.row)
				const isLegal = legal.some((d) => d.col === col && d.row === row)
				if (moving && isLegal) {
					if (online) room.sendMove(moving.id, col, row)
					else local.move(moving.id, col, row)
					setSelected(null)
					return
				}
			}
			// (Re)select one of the current player's own pieces.
			if (target && target.owner === state.turn) {
				setSelected({ col, row })
			} else {
				setSelected(null)
			}
		},
		[canControl, state, selected, legal, online, room, local],
	)

	const statusText = useMemo(() => {
		if (online) {
			if (room.status !== "open") return t("connecting")
			if (room.phase === "lobby" || !room.peerConnected) return t("waiting")
			return room.slot === state.turn ? t("turnYou") : t("turnOpponent")
		}
		if (vsAI) {
			if (local.thinking) return t("turnOpponent")
			return state.turn === local.humanSide ? t("turnYou") : t("turnOpponent")
		}
		return state.turn === 1 ? t("turnP1") : t("turnP2")
	}, [online, vsAI, room, state, local, t])

	const winnerText = useMemo(() => {
		if (!state.winner) return null
		if (online && room.slot) return state.winner === room.slot ? t("youWin") : t("youLose")
		if (vsAI) return state.winner === local.humanSide ? t("youWin") : t("youLose")
		return state.winner === 1 ? t("p1Win") : t("p2Win")
	}, [state.winner, online, vsAI, room.slot, local.humanSide, t])

	// win / lose from the local player's perspective (2P: treat as a win fanfare).
	const result = useMemo<"win" | "lose" | null>(() => {
		if (!state.winner) return null
		if (online && room.slot) return state.winner === room.slot ? "win" : "lose"
		if (vsAI) return state.winner === local.humanSide ? "win" : "lose"
		return "win"
	}, [state.winner, online, vsAI, room.slot, local.humanSide])

	// Highlight tone for the status badge.
	const statusTone: "mine" | "theirs" | "none" = useMemo(() => {
		if (state.winner) return "none"
		if (online && (room.status !== "open" || room.phase !== "play" || !room.peerConnected))
			return "none"
		return canControl ? "mine" : "theirs"
	}, [state.winner, online, room.status, room.phase, room.peerConnected, canControl])

	// --- Sound effects -----------------------------------------------------
	// Capture: play whenever the number of living pieces drops.
	const aliveRef = useRef<number>(-1)
	useEffect(() => {
		const alive = state.pieces.reduce((n, p) => (p.alive ? n + 1 : n), 0)
		if (aliveRef.current >= 0 && alive < aliveRef.current) playCapture()
		aliveRef.current = alive
	}, [state.pieces])

	// Win / lose fanfare, once per result.
	const resultRef = useRef<"win" | "lose" | null>(null)
	useEffect(() => {
		if (result && result !== resultRef.current) {
			if (result === "win") playWin()
			else playLose()
		}
		resultRef.current = result
	}, [result])

	const handleRematch = useCallback(() => {
		setSelected(null)
		if (online) room.rematch()
		else local.reset()
	}, [online, room, local])

	const canRematch = !online || room.status === "open"

	// Keep pieceById referenced (used by 3D picking helpers indirectly).
	void pieceById

	return (
		<div className={`card app${view === "3d" ? " wide" : ""}`}>
			<div className={`grid-2${view === "3d" ? " stacked" : ""}`}>
				<div className="stage">
					<div className="view-toggle">
						<button
							className={`chip ${view === "2d" ? "active" : ""}`}
							onClick={() => setView("2d")}
						>
							{t("view2d")}
						</button>
						<button
							className={`chip ${view === "3d" ? "active" : ""}`}
							onClick={() => setView("3d")}
						>
							{t("view3d")}
						</button>
					</div>
					{view === "2d" ? (
						<Board
							state={state}
							selected={selected}
							legal={legal}
							hints={movable}
							flip={flip}
							onCell={onCell}
						/>
					) : (
						<Board3D
							state={state}
							selected={selected}
							legal={legal}
							hints={movable}
							flip={flip}
							onCell={onCell}
						/>
					)}
				</div>
				<Hud
					statusText={statusText}
					statusTone={statusTone}
					winnerText={winnerText}
					moveCount={state.moveCount}
					hintText={hintText}
					onRematch={handleRematch}
					onBack={onBack}
					canRematch={canRematch}
				/>
			</div>
			{online && room.error ? <p className="footer">{room.error}</p> : null}

			{result ? (
				<div className={`result-overlay ${result}`}>
					<div className="result-card">
						<div className="result-emoji">{result === "win" ? "\u{1F3C6}" : "\u{1F4A7}"}</div>
						<div className="result-title">{winnerText}</div>
						<div className="row result-actions">
							<button className="primary" onClick={handleRematch} disabled={!canRematch}>
								{t("rematch")}
							</button>
							<button onClick={onBack}>{t("back")}</button>
						</div>
					</div>
				</div>
			) : null}
		</div>
	)
}
