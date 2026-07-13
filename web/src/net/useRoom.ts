import { useCallback, useEffect, useRef, useState } from "react"
import {
	decodeGrid,
	DEFAULT_SETTINGS,
	type GameSettings,
	type Phase,
	type PlayerSlot,
	type ServerMessage,
	type ClientMessage,
} from "@cell-wars/shared"

export interface RoomState {
	connected: boolean
	slot: PlayerSlot | null
	settings: GameSettings
	phase: Phase
	round: number
	grid: Uint8Array
	live: { p1: number; p2: number }
	cum: { p1: number; p2: number }
	result: { round: number; roundScore: { p1: number; p2: number }; final: boolean } | null
	peerConnected: boolean
	// Either an i18n key (e.g. "err.disconnected") or a raw server message.
	error: string | null
}

export function useRoom(wsUrl: string) {
	const wsRef = useRef<WebSocket | null>(null)
	const [state, setState] = useState<RoomState>({
		connected: false,
		slot: null,
		settings: DEFAULT_SETTINGS,
		phase: "lobby",
		round: 1,
		grid: new Uint8Array(DEFAULT_SETTINGS.width * DEFAULT_SETTINGS.height),
		live: { p1: 0, p2: 0 },
		cum: { p1: 0, p2: 0 },
		result: null,
		peerConnected: false,
		error: null,
	})

	const connect = useCallback(
		(room: string, name: string) => {
			const ws = new WebSocket(wsUrl)
			wsRef.current = ws
			ws.onopen = () => {
				setState((s) => ({ ...s, connected: true }))
				send({ t: "join", room, name })
			}
			ws.onclose = () =>
				setState((s) => ({
					...s,
					connected: false,
					error: s.phase === "lobby" ? "err.disconnected" : s.error,
				}))
			ws.onerror = () => setState((s) => ({ ...s, error: "err.connect_failed" }))
			ws.onmessage = (ev) => {
				const msg: ServerMessage = JSON.parse(ev.data)
				setState((s) => {
					switch (msg.t) {
						case "joined":
							return { ...s, slot: msg.slot, settings: msg.settings }
						case "peer":
							return { ...s, peerConnected: msg.connected }
						case "phase":
							return { ...s, phase: msg.phase, round: msg.round, result: null }
						case "grid":
							return { ...s, grid: decodeGrid(msg.grid), live: msg.live }
						case "result":
							return {
								...s,
								cum: msg.cumScore,
								result: { round: msg.round, roundScore: msg.roundScore, final: msg.final },
							}
						case "error":
							return { ...s, error: msg.code ? `err.${msg.code}` : msg.message }
						default:
							return s
					}
				})
			}
		},
		[wsUrl],
	)

	const send = useCallback((msg: ClientMessage) => {
		const ws = wsRef.current
		if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
	}, [])

	useEffect(() => () => wsRef.current?.close(), [])

	return { state, connect, send }
}
