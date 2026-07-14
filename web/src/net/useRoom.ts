import { useCallback, useEffect, useRef, useState } from "react"
import {
	initialState,
	type GameState,
	type Piece,
	type Player,
	type ServerMessage,
} from "@cell-wars/shared"

export type ConnStatus = "connecting" | "open" | "closed"

function defaultWsUrl(): string {
	const env = import.meta.env?.VITE_WS_URL
	if (env) return env
	if (typeof window === "undefined") return "ws://localhost:8787/ws"
	const { protocol, hostname, port } = window.location
	const wsProto = protocol === "https:" ? "wss:" : "ws:"
	// GitHub Codespaces forwards each port as a subdomain like
	// name-5173.app.github.dev -> swap the port segment to reach the backend.
	if (hostname.endsWith(".app.github.dev")) {
		return `${wsProto}//${hostname.replace(/-\d+\./, "-8787.")}/ws`
	}
	const host = port ? `${hostname}:8787` : hostname
	return `${wsProto}//${host}/ws`
}

export interface RoomApi {
	status: ConnStatus
	slot: Player | null
	phase: "lobby" | "play" | "over"
	peerConnected: boolean
	peerName: string | null
	state: GameState
	error: string | null
	sendMove: (pieceId: string, toCol: number, toRow: number) => void
	rematch: () => void
}

export function useRoom(room: string, name: string, active: boolean): RoomApi {
	const [status, setStatus] = useState<ConnStatus>("connecting")
	const [slot, setSlot] = useState<Player | null>(null)
	const [phase, setPhase] = useState<"lobby" | "play" | "over">("lobby")
	const [peerConnected, setPeerConnected] = useState(false)
	const [peerName, setPeerName] = useState<string | null>(null)
	const [state, setState] = useState<GameState>(() => initialState())
	const [error, setError] = useState<string | null>(null)
	const wsRef = useRef<WebSocket | null>(null)

	useEffect(() => {
		if (!active || !room) return
		const base = defaultWsUrl()
		// Pass the room in the URL so a Cloudflare Worker can route to the right
		// Durable Object. (The FastAPI backend ignores it and uses the join msg.)
		const url = base + (base.includes("?") ? "&" : "?") + "room=" + encodeURIComponent(room)
		const ws = new WebSocket(url)
		wsRef.current = ws
		setStatus("connecting")

		ws.onopen = () => {
			setStatus("open")
			ws.send(JSON.stringify({ t: "join", room, name }))
		}
		ws.onclose = () => setStatus("closed")
		ws.onerror = () => setStatus("closed")
		ws.onmessage = (ev) => {
			let msg: ServerMessage
			try {
				msg = JSON.parse(ev.data as string)
			} catch {
				return
			}
			switch (msg.t) {
				case "joined":
					setSlot(msg.slot)
					setError(null)
					break
				case "peer":
					setPeerConnected(msg.connected)
					setPeerName(msg.name ?? null)
					break
				case "phase":
					setPhase(msg.phase)
					break
				case "state":
					setState({
						pieces: msg.pieces as Piece[],
						turn: msg.turn,
						winner: msg.winner,
						moveCount: msg.moveCount,
					})
					break
				case "error":
					setError(msg.code ?? msg.message)
					break
			}
		}

		return () => {
			ws.onmessage = null
			ws.close()
			wsRef.current = null
		}
	}, [active, room, name])

	const sendMove = useCallback((pieceId: string, toCol: number, toRow: number) => {
		const ws = wsRef.current
		if (ws && ws.readyState === WebSocket.OPEN) {
			ws.send(JSON.stringify({ t: "move", pieceId, toCol, toRow }))
		}
	}, [])

	const rematch = useCallback(() => {
		const ws = wsRef.current
		if (ws && ws.readyState === WebSocket.OPEN) {
			ws.send(JSON.stringify({ t: "rematch" }))
		}
	}, [])

	return {
		status,
		slot,
		phase,
		peerConnected,
		peerName,
		state,
		error,
		sendMove,
		rematch,
	}
}
