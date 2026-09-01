import { CircleCheck } from "lucide-react"
import { useState } from "react"

import AnimatedContent from "@/components/reactbits/AnimatedContent"
import GameScreen from "@/components/GameScreen"
import Menu, { type GameConfig } from "@/components/Menu"
import { useLandingText } from "@/components/SiteSettings"
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

const decorations = [
	"left-[6%] top-[14%] h-24 w-10 rotate-[24deg]",
	"left-[14%] bottom-[16%] h-10 w-28 -rotate-[18deg]",
	"right-[8%] top-[18%] h-28 w-12 -rotate-[28deg]",
	"right-[16%] bottom-[12%] h-12 w-24 rotate-[16deg]",
]

export default function PlaySection() {
	const t = useLandingText()
	const [config, setConfig] = useState<GameConfig | null>(null)

	return (
		<section id="play" className="scroll-mt-16 pt-8 pb-16 sm:py-16 lg:py-24">
			<AnimatedContent distance={24} className="w-full">
				<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
					<div className="relative isolate overflow-hidden rounded-3xl bg-foreground px-6 py-16 text-background sm:px-12 lg:py-20">
						{decorations.map((position) => (
							<span
								key={position}
								aria-hidden="true"
								className={cn(
									"absolute -z-10 rounded-md bg-background/8",
									position,
								)}
							/>
						))}

						<div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
							<div className="mx-auto flex max-w-2xl flex-col items-center text-center lg:mx-0 lg:items-start lg:text-left">
								<span className="rounded-full border border-background/40 px-3 py-1 text-xs font-medium">
									{t("playSectionEyebrow")}
								</span>

								<h2 className="mt-6 text-3xl font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl">
									{t("playSectionTitle")}
								</h2>

								<p className="mt-5 text-base leading-7 text-background/70">
									{t("playSectionSubtitle")}
								</p>

								<ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm text-background/80 lg:justify-start">
									<li className="flex items-center gap-2">
										<CircleCheck className="size-4 shrink-0" aria-hidden="true" />
										{t("playSectionBenefitModes")}
									</li>
									<li className="flex items-center gap-2">
										<CircleCheck className="size-4 shrink-0" aria-hidden="true" />
										{t("playSectionBenefitBoards")}
									</li>
								</ul>
							</div>

							<div className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-xl lg:justify-self-end">
								<Menu onStart={setConfig} />
							</div>
						</div>
					</div>
				</div>
			</AnimatedContent>

			<Dialog
				open={config !== null}
				onOpenChange={(next) => {
					if (!next) setConfig(null)
				}}
			>
				<DialogContent className="h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] overflow-y-auto overscroll-contain p-2 sm:h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-2rem)] sm:max-w-[calc(100%-2rem)] sm:p-3 lg:p-4">
					<DialogHeader className="sr-only">
						<DialogTitle>{t("playSectionTitle")}</DialogTitle>
						<DialogDescription>{t("playSectionSubtitle")}</DialogDescription>
					</DialogHeader>
					{config ? (
						<div className="flex min-h-full min-w-0 items-start justify-center md:items-center">
							<GameScreen config={config} onBack={() => setConfig(null)} />
						</div>
					) : null}
				</DialogContent>
			</Dialog>
		</section>
	)
}
