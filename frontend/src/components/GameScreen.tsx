import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import {
	legalDestinations,
	pieceAt,
	trapOwner,
	type Player,
} from "@cell-wars/shared"
import { Box, Grid3X3 } from "lucide-react"
import { showNotification } from "@/components/sync-notification"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useI18n } from "../i18n"
import { useLocalGame } from "../game/useLocalGame"
import { useRoom } from "../net/useRoom"
import { playCapture, playLose, playWin } from "../game/sounds"
import {
	api,
	DEFAULT_SHAPE_GRID_SETTINGS,
	type CutInEventType,
	type GameEffects,
} from "../lib/api"
import Board, { type Coord } from "./Board"
import Board3D from "./Board3D"
import CaptureCutInOverlay, {
	captureTimingStyle,
	type CaptureCutInEvent,
} from "./CaptureCutInOverlay"
import AnimatedContent from "./reactbits/AnimatedContent"
import Hud from "./Hud"
import type { GameConfig } from "./Menu"
import { cn } from "@/lib/utils"

interface GameScreenProps {
	config: GameConfig
	onBack: () => void
}

const DEFAULT_GAME_EFFECTS: GameEffects = {
	background: DEFAULT_SHAPE_GRID_SETTINGS,
	cut_in_duration_seconds: 1,
	cut_in_texts: [
		{ id: -1, event_type: "capture", text: "CAPTURED!" },
		{ id: -2, event_type: "giant-slayer", text: "GIANT SLAYER!" },
		{ id: -3, event_type: "ambush", text: "AMBUSH!" },
	],
}

export default function GameScreen({ config, onBack }: GameScreenProps) {
	const { t } = useI18n()
	const online = config.mode === "online"
	const vsAI = config.mode === "ai"
	const [captureCutIn, setCaptureCutIn] = useState<CaptureCutInEvent | null>(null)
	const [gameEffects, setGameEffects] = useState<GameEffects>(DEFAULT_GAME_EFFECTS)

	const local = useLocalGame(vsAI, config.difficulty, Boolean(captureCutIn))
	const room = useRoom(config.room, config.name, online)

	useEffect(() => {
		if (online && room.error) {
			showNotification("error", `${t("disconnected")}: ${room.error}`)
		}
	}, [online, room.error, t])

	const state = online ? room.state : local.state
	const [selected, setSelected] = useState<Coord | null>(null)
	const [view, setView] = useState<"2d" | "3d">("2d")
	const previousStateRef = useRef(state)

	useEffect(() => {
		let active = true
		api
			.gameEffects()
			.then((effects) => active && setGameEffects(effects))
			.catch(() => undefined)
		return () => {
			active = false
		}
	}, [])

	useLayoutEffect(() => {
		const previous = previousStateRef.current
		previousStateRef.current = state
		if (state.moveCount !== previous.moveCount + 1) return

		const defender = previous.pieces.find(
			(piece) =>
				piece.alive &&
				!state.pieces.some((nextPiece) => nextPiece.id === piece.id && nextPiece.alive),
		)
		if (!defender) return
		const attacker = state.pieces.find(
			(piece) =>
				piece.alive &&
				piece.owner !== defender.owner &&
				piece.col === defender.col &&
				piece.row === defender.row,
		)
		if (!attacker) return

		const isGiantSlayer = attacker.animal === "rat" && defender.animal === "elephant"
		const isAmbush = trapOwner(defender.col, defender.row) === attacker.owner
		const eventType: CutInEventType = isGiantSlayer
			? "giant-slayer"
			: isAmbush
				? "ambush"
				: "capture"
		const texts = gameEffects.cut_in_texts.filter((item) => item.event_type === eventType)
		const fallback = DEFAULT_GAME_EFFECTS.cut_in_texts.find(
			(item) => item.event_type === eventType,
		)!.text
		setSelected(null)
		setCaptureCutIn({
			id: state.moveCount,
			attacker,
			defender,
			isSpecial: isGiantSlayer ? "giant-slayer" : isAmbush ? "ambush" : null,
			text: texts.length ? texts[(state.moveCount - 1) % texts.length].text : fallback,
			position: { col: defender.col, row: defender.row },
		})
	}, [gameEffects, state])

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
		!captureCutIn &&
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
	// In local hot-seat (2 players on one device) both sides are "mine", so the
	// bar would always pulse blue even on "Red to move". Instead, colour the bar
	// by the side that is actually to move (p1 = blue, p2 = red).
	const statusTone: "mine" | "theirs" | "p1" | "p2" | "none" = useMemo(() => {
		if (state.winner) return "none"
		if (online && (room.status !== "open" || room.phase !== "play" || !room.peerConnected))
			return "none"
		if (!online && !vsAI) return state.turn === 1 ? "p1" : "p2"
		return canControl ? "mine" : "theirs"
	}, [state.winner, online, vsAI, room.status, room.phase, room.peerConnected, canControl, state.turn])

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
		setCaptureCutIn(null)
		if (online) room.rematch()
		else local.reset()
	}, [online, room, local])
	const handleCaptureComplete = useCallback(() => setCaptureCutIn(null), [])

	const canRematch = !online || room.status === "open"

	return (
		<>
			<Card
				className={cn(
					"w-full min-w-0 gap-3 py-3 sm:gap-4 sm:py-4 lg:gap-6 lg:py-6",
					view === "3d" ? "max-w-6xl" : "max-w-5xl",
					captureCutIn && "capture-screen-shake",
				)}
				style={captureTimingStyle(gameEffects.cut_in_duration_seconds)}
			>
				<CardHeader className="flex flex-col items-stretch justify-between gap-3 px-3 sm:flex-row sm:items-center sm:gap-4 sm:px-4 lg:px-6">
					<CardTitle className="text-base sm:text-lg">{t("title")}</CardTitle>
					<ToggleGroup
						type="single"
						variant="outline"
						value={view}
						onValueChange={(value) => value && setView(value as "2d" | "3d")}
						aria-label={t("view")}
						className="grid w-full grid-cols-2 sm:w-auto"
					>
						<ToggleGroupItem value="2d" aria-label={t("view2d")} className="min-h-11">
							<Grid3X3 />
							{t("view2d")}
						</ToggleGroupItem>
						<ToggleGroupItem value="3d" aria-label={t("view3d")} className="min-h-11">
							<Box />
							{t("view3d")}
						</ToggleGroupItem>
					</ToggleGroup>
				</CardHeader>
				<CardContent className="flex flex-col gap-3 px-3 sm:gap-4 sm:px-4 lg:gap-5 lg:px-6">
					<div
						className="grid min-w-0 items-start gap-3 sm:gap-4 md:grid-cols-[minmax(0,1fr)_minmax(14rem,18rem)] lg:gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]"
					>
						<div className="flex min-w-0 justify-center">
							{view === "2d" ? (
								<Board
									state={state}
									selected={selected}
									legal={legal}
									hints={movable}
									flip={flip}
									disabled={!canControl}
									captureEvent={captureCutIn}
									onCell={onCell}
								/>
							) : (
								<AnimatedContent
									className="w-full max-w-6xl"
									distance={18}
									duration={0.45}
									scale={0.96}
									rotateX={8}
								>
									<Board3D
										state={state}
										selected={selected}
										legal={legal}
										hints={movable}
										flip={flip}
										disabled={!canControl}
										captureEvent={captureCutIn}
										onCell={onCell}
									/>
								</AnimatedContent>
							)}
						</div>
						<div className="w-full min-w-0">
							<Hud
								statusText={statusText}
								statusTone={statusTone}
								activePlayer={state.turn}
								winnerText={winnerText}
								moveCount={state.moveCount}
								hintText={hintText}
								onRematch={handleRematch}
								onBack={onBack}
								canRematch={canRematch}
							/>
						</div>
					</div>

				</CardContent>
			</Card>

			<Dialog open={Boolean(result)} onOpenChange={() => undefined}>
				<DialogContent showCloseButton={false}>
					<DialogHeader className="items-center text-center sm:text-center">
						<div className="text-6xl" aria-hidden="true">
							{result === "win" ? "\u{1F3C6}" : "\u{1F4A7}"}
						</div>
						<DialogTitle className="text-2xl">{winnerText}</DialogTitle>
						<DialogDescription>{t("subtitle")}</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant="outline" onClick={onBack}>{t("back")}</Button>
						<Button onClick={handleRematch} disabled={!canRematch}>{t("rematch")}</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{captureCutIn ? (
				<CaptureCutInOverlay
					key={captureCutIn.id}
					event={captureCutIn}
					durationSeconds={gameEffects.cut_in_duration_seconds}
					onComplete={handleCaptureComplete}
				/>
			) : null}
		</>
	)
}
