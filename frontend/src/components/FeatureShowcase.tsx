import { ANIMALS } from "@cell-wars/shared"
import { Bot, Users } from "lucide-react"
import type { ReactNode } from "react"

import BoardMockup from "@/components/BoardMockup"
import AnimatedContent from "@/components/reactbits/AnimatedContent"
import { useLandingText } from "@/components/SiteSettings"
import { cn } from "@/lib/utils"

function BentoCard({
	title,
	description,
	center = false,
	className,
	children,
}: {
	title: string
	description: string
	center?: boolean
	className?: string
	children: ReactNode
}) {
	return (
		<div
			className={cn(
				"flex flex-col overflow-hidden rounded-2xl border bg-background p-6",
				center && "items-center text-center",
				className,
			)}
		>
			<h3 className="text-lg font-semibold">{title}</h3>
			<p
				className={cn(
					"mt-3 text-sm leading-6 text-muted-foreground",
					center && "max-w-sm",
				)}
			>
				{description}
			</p>
			<div className="mt-6 min-h-0 flex-1">{children}</div>
		</div>
	)
}

export default function FeatureShowcase() {
	const t = useLandingText()

	return (
		<section id="features" className="scroll-mt-16 bg-muted py-8 sm:py-16 lg:py-24">
			<AnimatedContent distance={24} className="w-full">
				<div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-3 lg:px-8">
					<div className="flex flex-col gap-6">
						<BentoCard title={t("featLocalTitle")} description={t("featLocalDesc")}>
							<div className="flex items-center justify-center gap-4">
								<span className="flex size-14 items-center justify-center rounded-full border-2 border-chart-2 bg-chart-2/20 text-2xl">
									🐘
								</span>
								<Users className="size-5 text-muted-foreground" aria-hidden="true" />
								<span className="flex size-14 items-center justify-center rounded-full border-2 border-destructive bg-destructive/15 text-2xl">
									🐅
								</span>
							</div>
						</BentoCard>

						<BentoCard
							title={t("feat3dTitle")}
							description={t("feat3dDesc")}
							className="flex-1"
						>
							<div className="flex h-full items-end justify-center overflow-hidden">
								<BoardMockup className="w-56 -rotate-12 translate-y-6" />
							</div>
						</BentoCard>
					</div>

					<BentoCard
						title={t("featAiTitle")}
						description={t("featAiDesc")}
						center
						className="lg:min-h-[34rem]"
					>
						<div className="flex h-full w-full flex-col gap-4 rounded-xl border bg-card p-4 text-left">
							<div className="flex min-h-0 flex-1 items-start justify-center overflow-hidden">
								<BoardMockup className="w-48 shrink-0" />
							</div>
							<div className="flex flex-col gap-3">
								{ANIMALS.slice(0, 3).map(({ animal, rank, emoji }, index) => (
									<div
										key={animal}
										className={cn(
											"flex items-center gap-3 rounded-lg border px-3 py-2 text-sm",
											index === 0 && "border-primary bg-accent",
										)}
									>
										<span className="text-base">{emoji}</span>
										<span className="font-mono text-xs text-muted-foreground">
											{String.fromCharCode(66 + index)}
											{7 - index} → {String.fromCharCode(66 + index)}
											{6 - index}
										</span>
										<span className="ml-auto font-mono text-xs tabular-nums">
											+{rank * 12}
										</span>
									</div>
								))}
								<div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
									<Bot className="size-4" aria-hidden="true" />
									{t("featAiTitle")}
								</div>
							</div>
						</div>
					</BentoCard>

					<div className="flex flex-col gap-6">
						<BentoCard title={t("featOnlineTitle")} description={t("featOnlineDesc")}>
							<div className="flex items-center justify-center gap-2">
								{["J", "U", "N", "G", "L", "E"].map((character, index) => (
									<span
										key={index}
										className="flex size-10 items-center justify-center rounded-lg border bg-card font-mono text-lg font-semibold"
									>
										{character}
									</span>
								))}
							</div>
						</BentoCard>

						<BentoCard
							title={t("featRulesTitle")}
							description={t("featRulesDesc")}
							className="flex-1"
						>
							<div className="flex h-full flex-col justify-between gap-6">
								<div className="flex flex-wrap gap-2">
									{["server/engine.py", "jungle-python/", "packages/shared/"].map(
										(path) => (
											<span
												key={path}
												className="rounded-md border bg-card px-2 py-1 font-mono text-xs text-muted-foreground"
											>
												{path}
											</span>
										),
									)}
								</div>
								<div className="w-full rounded-xl border bg-foreground p-4 font-mono text-xs leading-6 text-background">
									<p className="text-background/60">$ python3 test_equivalence.py</p>
									<p>OK: 60 random games, 12898 plies</p>
									<p>engine.py == jungle_np</p>
								</div>
							</div>
						</BentoCard>
					</div>
				</div>
			</AnimatedContent>
		</section>
	)
}
