import { useRef } from "react"
import {
	motion,
	useReducedMotion,
	useScroll,
	useTransform,
	type MotionValue,
} from "motion/react"

import { cn } from "@/lib/utils"

function RevealWord({
	progress,
	index,
	count,
	word,
}: {
	progress: MotionValue<number>
	index: number
	count: number
	word: string
}) {
	const start = (index / count) * 0.75
	const end = Math.min(start + 0.25, 1)
	const opacity = useTransform(progress, [start, end], [0.16, 1])
	const filter = useTransform(progress, [start, end], ["blur(4px)", "blur(0px)"])

	return (
		<motion.span aria-hidden="true" className="inline-block" style={{ filter, opacity }}>
			{word}&nbsp;
		</motion.span>
	)
}

/**
 * React Bits Scroll Reveal, implemented with the project's existing Motion runtime.
 * Text stays accessible as one label while words progressively sharpen on scroll.
 */
export default function ScrollReveal({
	text,
	className,
}: {
	text: string
	className?: string
}) {
	const ref = useRef<HTMLSpanElement>(null)
	const prefersReducedMotion = useReducedMotion()
	const { scrollYProgress } = useScroll({
		target: ref,
		offset: ["start 0.9", "end 0.55"],
	})
	const rotate = useTransform(scrollYProgress, [0, 1], [2, 0])
	const words = text.split(/\s+/)

	if (prefersReducedMotion) {
		return <span className={className}>{text}</span>
	}

	return (
		<motion.span
			ref={ref}
			aria-label={text}
			className={cn("inline-block", className)}
			style={{ rotate }}
		>
			{words.map((word, index) => (
				<RevealWord
					key={`${word}-${index}`}
					progress={scrollYProgress}
					index={index}
					count={words.length}
					word={word}
				/>
			))}
		</motion.span>
	)
}
