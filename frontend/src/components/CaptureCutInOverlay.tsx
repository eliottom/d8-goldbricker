import { useEffect, type CSSProperties } from "react"
import { EMOJI_OF, type Piece } from "@cell-wars/shared"
import { useReducedMotion } from "motion/react"

export type CaptureSpecial = "giant-slayer" | "ambush" | null

export interface CaptureCutInEvent {
	id: number
	attacker: Piece
	defender: Piece
	isSpecial: CaptureSpecial
	text: string
	position: { col: number; row: number }
}

interface CaptureCutInOverlayProps {
	event: CaptureCutInEvent
	durationSeconds: number
	onComplete: () => void
}

const PARTICLES = [
	[-72, -42, -18],
	[-54, 36, 24],
	[-30, -58, 42],
	[-18, 64, -34],
	[12, -68, 18],
	[28, 58, 38],
	[48, -44, -28],
	[68, 30, 30],
	[-82, 8, 48],
	[82, -8, -42],
	[-42, 4, 12],
	[44, 8, -12],
] as const

function particleStyle([x, y, rotate]: (typeof PARTICLES)[number], scale = 1): CSSProperties {
	return {
		"--capture-x": `${x * scale}px`,
		"--capture-y": `${y * scale}px`,
		"--capture-rotate": `${rotate}deg`,
	} as CSSProperties
}

function durationMs(seconds: number): number {
	return Math.round(Math.min(5, Math.max(0.3, seconds || 1)) * 1000)
}

export function captureTimingStyle(seconds: number): CSSProperties {
	return { "--capture-duration": `${durationMs(seconds)}ms` } as CSSProperties
}

export function CapturedPieceBurst({ event }: { event: CaptureCutInEvent }) {
	return (
		<span className="capture-piece-burst" aria-hidden="true">
			<span className="capture-piece-burst__glyph">{EMOJI_OF[event.defender.animal]}</span>
			{PARTICLES.map((particle, index) => (
				<span
					key={index}
					className="capture-piece-burst__particle"
					style={particleStyle(particle, 0.42)}
				/>
			))}
		</span>
	)
}

export default function CaptureCutInOverlay({
	event,
	durationSeconds,
	onComplete,
}: CaptureCutInOverlayProps) {
	const prefersReducedMotion = useReducedMotion()

	useEffect(() => {
		const timer = window.setTimeout(
			onComplete,
			prefersReducedMotion ? 320 : durationMs(durationSeconds),
		)
		return () => window.clearTimeout(timer)
	}, [durationSeconds, event.id, onComplete, prefersReducedMotion])

	return (
		<div
			className={`capture-cut-in${event.isSpecial ? ` capture-cut-in--${event.isSpecial}` : ""}`}
			role="alert"
			aria-label={`${event.text} ${event.attacker.animal} captured ${event.defender.animal}`}
			style={captureTimingStyle(durationSeconds)}
		>
			<div className="capture-cut-in__backdrop" />
			<div className="capture-cut-in__impact" aria-hidden="true" />
			{PARTICLES.map((particle, index) => (
				<span
					key={index}
					className="capture-cut-in__particle"
					style={particleStyle(particle)}
					aria-hidden="true"
				/>
			))}
			<div className="capture-cut-in__banner">
				<div className="capture-cut-in__banner-content">
					<span className="capture-cut-in__matchup" aria-hidden="true">
						{EMOJI_OF[event.attacker.animal]}
						<span>VS</span>
						{EMOJI_OF[event.defender.animal]}
					</span>
					<strong>{event.text}</strong>
				</div>
			</div>
		</div>
	)
}
