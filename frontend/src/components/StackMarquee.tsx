import { ArrowUpRight } from "lucide-react"

import AnimatedContent from "@/components/reactbits/AnimatedContent"
import { useLandingText } from "@/components/SiteSettings"
import { cn } from "@/lib/utils"

const STACK = [
	["React", "TypeScript", "Vite", "Tailwind", "shadcn"],
	["FastAPI", "Python", "numpy", "WebSocket", "SQLite"],
	["Docker", "Nginx", "Compose", "Uvicorn", "Pydantic"],
	["Three.js", "motion", "Zustand", "matplotlib", "React Bits"],
]

function MarqueeColumn({ items, reverse }: { items: string[]; reverse: boolean }) {
	return (
		<div className="h-[26rem] overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_15%,black_85%,transparent)]">
			<div
				className={cn(
					"flex flex-col gap-5 [animation:marquee-y_28s_linear_infinite] motion-reduce:[animation:none]",
					reverse && "[animation-direction:reverse]",
				)}
			>
				{[...items, ...items].map((label, index) => (
					<span
						key={`${label}-${index}`}
						className="flex size-16 shrink-0 items-center justify-center rounded-full border bg-card px-2 text-center text-[0.65rem] font-medium leading-tight shadow-xs"
					>
						{label}
					</span>
				))}
			</div>
		</div>
	)
}

export default function StackMarquee() {
	const t = useLandingText()

	return (
		<section id="stack" className="scroll-mt-16 py-8 sm:py-16 lg:py-24">
			<AnimatedContent distance={24} className="w-full">
				<div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
					<div className="min-w-0">
						<p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
							{t("stackEyebrow")}
						</p>
						<h2 className="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
							{t("stackTitle")}
						</h2>
						<p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
							{t("stackSubtitle")}
						</p>
						<a
							href="#project-info"
							className="mt-6 inline-flex min-h-11 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
						>
							{t("stackCta")}
							<ArrowUpRight className="size-4" aria-hidden="true" />
						</a>
					</div>

					<div
						className="grid grid-cols-4 justify-items-center gap-4"
						aria-hidden="true"
					>
						{STACK.map((items, index) => (
							<MarqueeColumn
								key={index}
								items={items}
								reverse={index % 2 === 1}
							/>
						))}
					</div>
				</div>
			</AnimatedContent>
		</section>
	)
}
