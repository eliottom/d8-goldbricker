import { ChevronLeft, ChevronRight, Star } from "lucide-react"
import { useEffect, useState } from "react"

import AnimatedContent from "@/components/reactbits/AnimatedContent"
import { useLandingText } from "@/components/SiteSettings"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { api, type Developer } from "@/lib/api"
import { cn } from "@/lib/utils"

const VISIBLE = 3

function initials(name: string) {
	return name
		.split(" ", 2)
		.map((part) => part[0])
		.join("")
		.toUpperCase()
}

function DeveloperCard({
	developer,
	fallbackBio,
	visitLabel,
}: {
	developer: Developer
	fallbackBio: string
	visitLabel: string
}) {
	return (
		<article className="flex h-full flex-col rounded-2xl border bg-background p-6">
			<div
				className="flex gap-0.5 text-amber-500"
				role="img"
				aria-label="5 / 5"
			>
				{Array.from({ length: 5 }, (_, index) => (
					<Star key={index} className="size-4 fill-current" aria-hidden="true" />
				))}
			</div>

			<p className="mt-5 flex-1 text-sm leading-6 text-muted-foreground">
				{developer.bio || fallbackBio}
			</p>

			<div className="mt-6 flex items-center gap-3">
				<Avatar className="size-10">
					<AvatarImage
						src="/assets/testimonials-player.png"
						alt=""
						className="object-cover"
					/>
					<AvatarFallback>{initials(developer.name)}</AvatarFallback>
				</Avatar>
				<div className="min-w-0">
					<h3 className="truncate text-sm font-medium">{developer.name}</h3>
					<p className="truncate text-xs text-muted-foreground">
						{developer.role}
					</p>
				</div>
				{developer.url ? (
					<a
						href={developer.url}
						target="_blank"
						rel="noreferrer"
						className="ml-auto shrink-0 text-xs font-medium underline-offset-4 hover:underline"
					>
						{visitLabel}
					</a>
				) : null}
			</div>
		</article>
	)
}

export default function Credits() {
	const t = useLandingText()
	const [developers, setDevelopers] = useState<Developer[]>([])
	const [loaded, setLoaded] = useState(false)
	const [start, setStart] = useState(0)

	useEffect(() => {
		api
			.credits()
			.then(({ developers }) => setDevelopers(developers))
			.catch(() => setDevelopers([]))
			.finally(() => setLoaded(true))
	}, [])

	const total = developers.length
	const visible = Array.from({ length: Math.min(VISIBLE, total) }, (_, index) =>
		developers[(start + index) % total],
	)
	const move = (step: number) =>
		setStart((index) => (index + step + total) % total)

	return (
		<section id="credits" className="scroll-mt-16 bg-muted py-8 sm:py-16 lg:py-24">
			<AnimatedContent distance={24} className="w-full">
				<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
					<div className="flex flex-col items-center gap-4 text-center">
						<h2 className="max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
							{t("creditsTitle")}
						</h2>
						<p className="max-w-2xl text-base text-muted-foreground">
							{t("creditsSubtitle")}
						</p>
					</div>

					{!loaded ? (
						<div
							className="mt-12 grid gap-6 sm:mt-16 md:grid-cols-3"
							aria-busy="true"
							aria-label={t("creditsTitle")}
						>
							{Array.from({ length: 3 }, (_, index) => (
								<Skeleton key={index} className="h-56 rounded-2xl" />
							))}
						</div>
					) : total === 0 ? (
						<p className="mt-12 text-center text-sm text-muted-foreground">
							{t("creditsEmpty")}
						</p>
					) : (
						<>
							<div
								className={cn(
									"mt-12 grid gap-6 sm:mt-16",
									total >= 3
										? "md:grid-cols-2 lg:grid-cols-3"
										: total === 2
											? "mx-auto max-w-3xl md:grid-cols-2"
											: "mx-auto max-w-md",
								)}
							>
								{visible.map((developer, index) => (
									<div
										key={`${developer.id}-${index}`}
										className={index === 2 ? "max-md:hidden" : undefined}
									>
										<DeveloperCard
											developer={developer}
											fallbackBio={t("creditsSubtitle")}
											visitLabel={t("developerVisit")}
										/>
									</div>
								))}
							</div>

							{total > VISIBLE ? (
								<div className="mt-12 flex items-center justify-center gap-3">
									<Button
										type="button"
										variant="secondary"
										size="icon"
										className="rounded-full"
										aria-label="Previous"
										onClick={() => move(-1)}
									>
										<ChevronLeft />
									</Button>
									<Button
										type="button"
										size="icon"
										className="rounded-full"
										aria-label="Next"
										onClick={() => move(1)}
									>
										<ChevronRight />
									</Button>
								</div>
							) : null}
						</>
					)}
				</div>
			</AnimatedContent>
		</section>
	)
}
