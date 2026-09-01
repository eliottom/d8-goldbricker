import { motion, useReducedMotion } from "motion/react"
import type { ReactNode } from "react"

/**
 * React Bits — AnimatedContent
 * Reveals children with a soft upward ease-out entrance when scrolled into view.
 */
export default function AnimatedContent({
	children,
	delay = 0,
	distance = 24,
	duration = 0.55,
	scale = 1,
	rotateX = 0,
	className,
}: {
	children: ReactNode
	delay?: number
	distance?: number
	duration?: number
	scale?: number
	rotateX?: number
	className?: string
}) {
	const prefersReducedMotion = useReducedMotion()
	const hidden = { opacity: 0, y: distance, scale, rotateX, transformPerspective: 1000 }
	const shown = { opacity: 1, y: 0, scale: 1, rotateX: 0, transformPerspective: 1000 }
	const once = { once: true, amount: 0.2 }
	const transition = { duration, delay, ease: [0.22, 1, 0.36, 1] }
	return (
		<motion.div
			className={className}
			initial={prefersReducedMotion ? false : hidden}
			whileInView={prefersReducedMotion ? undefined : shown}
			viewport={once}
			transition={transition}
		>
			{children}
		</motion.div>
	)
}
