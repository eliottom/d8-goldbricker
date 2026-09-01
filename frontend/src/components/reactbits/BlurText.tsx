import { motion } from "motion/react"
import { cn } from "@/lib/utils"

/**
 * React Bits — BlurText
 * Words fade + de-blur in sequence on mount. Ease-out entrance (Emil taste).
 */
export default function BlurText({
	text,
	className,
	delay = 0.05,
}: {
	text: string
	className?: string
	delay?: number
}) {
	const words = text.split(" ")
	const hidden = { opacity: 0, filter: "blur(8px)", y: 8 }
	const shown = { opacity: 1, filter: "blur(0px)", y: 0 }
	return (
		<span className={cn("inline-flex flex-wrap gap-x-[0.25em]", className)}>
			{words.map((word, i) => {
				const transition = { duration: 0.5, delay: i * delay, ease: [0.22, 1, 0.36, 1] }
				return (
					<motion.span
						key={`${word}-${i}`}
						initial={hidden}
						animate={shown}
						transition={transition}
						className="inline-block"
					>
						{word}
					</motion.span>
				)
			})}
		</span>
	)
}
