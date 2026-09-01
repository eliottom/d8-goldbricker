import { ANIMALS } from "@cell-wars/shared"
import { ArrowUpRight, Bot, Users, Wifi } from "lucide-react"

import BoardMockup from "@/components/BoardMockup"
import AnimatedContent from "@/components/reactbits/AnimatedContent"
import ShinyText from "@/components/reactbits/ShinyText"
import { useLandingText, useSiteSettings } from "@/components/SiteSettings"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const modeIcons = [Users, Bot, Wifi]
const modeKeys = ["featLocalTitle", "featAiTitle", "featOnlineTitle"]

export default function HeroSection() {
	const t = useLandingText()
	const { settings } = useSiteSettings()

	return (
		<section
			id="hero"
			className="relative -mt-16 flex flex-col overflow-hidden pt-24 scroll-mt-16 sm:pt-32 lg:pt-40"
		>
			{/* ponytail: CSS gradient sampled from lp16's sky photo (#C5E5F4) — no CDN image. */}
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[58rem] bg-[linear-gradient(to_bottom,var(--hero-sky)_0%,var(--hero-sky)_25%,transparent_100%)]"
			/>

			<AnimatedContent distance={24} className="w-full">
				<div className="mx-auto flex max-w-7xl flex-col items-center px-4 text-center sm:px-6 lg:px-8">
					<Badge variant="outline" className="h-auto rounded-full text-sm font-normal">
						{t("heroBadge")}
					</Badge>

					<h1 className="mt-6 max-w-3xl text-4xl font-bold leading-none tracking-tight text-balance sm:text-5xl">
						<ShinyText
							text={settings.shiny_text || t("heroTitle")}
							baseColor={settings.shiny_base_color}
							highlightColor={settings.shiny_highlight_color}
							speed={settings.shiny_speed_seconds}
							disabled={settings.shiny_disabled}
						/>
					</h1>

					<p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground">
						{t("heroSubtitle")}
					</p>

					<div className="mt-8 flex items-center gap-1 rounded-full border bg-background/80 p-1.5 shadow-sm backdrop-blur">
						<a
							href="#pieces"
							className={cn(
								buttonVariants({ variant: "ghost" }),
								"h-10 rounded-full px-5 max-sm:hidden",
							)}
						>
							{t("heroCtaLearn")}
						</a>
						<a href="#play" className={cn(buttonVariants(), "h-10 rounded-full px-5")}>
							{t("heroCtaPlay")}
							<ArrowUpRight data-icon="inline-end" />
						</a>
					</div>
				</div>
			</AnimatedContent>

			<AnimatedContent delay={0.12} distance={28} scale={0.98} className="w-full">
				<div className="mx-auto mt-12 flex max-w-7xl items-end justify-center gap-4 px-4 sm:mt-16 sm:px-6 lg:px-8">
					<div className="w-56 shrink-0 -rotate-6 rounded-3xl border bg-card p-5 shadow-lg max-lg:hidden">
						<p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
							{t("piecesEyebrow")}
						</p>
						<ul className="mt-4 flex flex-col gap-2.5">
							{ANIMALS.slice(0, 5).map(({ animal, rank, emoji }) => (
								<li key={animal} className="flex items-center gap-3 text-sm">
									<span className="flex size-8 items-center justify-center rounded-full border bg-muted text-base">
										{emoji}
									</span>
									<span className="font-medium">{t(`piece${animal[0].toUpperCase()}${animal.slice(1)}Name`)}</span>
									<span className="ml-auto font-mono text-xs text-muted-foreground">
										0{rank}
									</span>
								</li>
							))}
						</ul>
					</div>

					<BoardMockup className="w-full max-w-sm shrink-0 -translate-y-4 shadow-xl" />

					<div className="w-56 shrink-0 rotate-6 rounded-3xl border bg-card p-5 shadow-lg max-lg:hidden">
						<p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
							{t("playSectionEyebrow")}
						</p>
						<ul className="mt-4 flex flex-col gap-3">
							{modeIcons.map((Icon, index) => (
								<li key={modeKeys[index]} className="flex items-center gap-3 text-sm">
									<span className="flex size-8 items-center justify-center rounded-full border bg-muted">
										<Icon className="size-4" aria-hidden="true" />
									</span>
									<span className="font-medium">{t(modeKeys[index])}</span>
								</li>
							))}
						</ul>
					</div>
				</div>
			</AnimatedContent>
		</section>
	)
}
