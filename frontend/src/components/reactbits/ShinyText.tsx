import { cn } from "@/lib/utils"
import { useReducedMotion } from "motion/react"
import type { CSSProperties } from "react"

/**
 * React Bits — ShinyText
 * A gradient shimmer sweeps across the text. Pure CSS (see .rb-shiny-text).
 */
export default function ShinyText({
	text,
	baseColor,
	highlightColor,
	speed = 2.4,
	disabled = false,
	className,
}: {
	text: string
	baseColor?: string
	highlightColor?: string
	speed?: number
	disabled?: boolean
	className?: string
}) {
	const prefersReducedMotion = useReducedMotion()
	const style = {
		"--rb-shiny-base": baseColor,
		"--rb-shiny-highlight": highlightColor,
		"--rb-shiny-speed": `${speed}s`,
	} as CSSProperties

	return (
		<span
			className={cn(!prefersReducedMotion && !disabled && "rb-shiny-text", className)}
			style={style}
		>
			{text}
		</span>
	)
}
