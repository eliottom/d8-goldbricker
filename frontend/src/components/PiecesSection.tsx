import { ANIMALS, type Animal } from "@cell-wars/shared"

import BoardMockup from "@/components/BoardMockup"
import AnimatedContent from "@/components/reactbits/AnimatedContent"
import ScrollReveal from "@/components/reactbits/ScrollReveal"
import { useLandingText } from "@/components/SiteSettings"
import { cn } from "@/lib/utils"

const capitalized = (animal: Animal) =>
	`${animal[0].toUpperCase()}${animal.slice(1)}`

function PieceItem({
	animal,
	emoji,
	rank,
	align,
}: {
	animal: Animal
	emoji: string
	rank: number
	align: "start" | "end"
}) {
	const t = useLandingText()
	return (
		<div
			className={cn(
				"flex gap-4",
				align === "end" ? "lg:flex-row-reverse lg:text-right" : "",
			)}
		>
			<span
				className="flex size-11 shrink-0 items-center justify-center rounded-full border bg-card text-xl shadow-xs"
				aria-hidden="true"
			>
				{emoji}
			</span>
			<div className="min-w-0">
				<h4 className="text-base font-semibold">
					{t(`piece${capitalized(animal)}Name`)}
					<span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
						0{rank}
					</span>
				</h4>
				<p className="mt-1 text-sm leading-6 text-muted-foreground">
					{t(`piece${capitalized(animal)}Description`)}
				</p>
			</div>
		</div>
	)
}

export default function PiecesSection() {
	const t = useLandingText()
	const left = ANIMALS.slice(0, 4)
	const right = ANIMALS.slice(4)

	return (
		<section id="pieces" className="scroll-mt-16 py-8 sm:py-16 lg:py-24">
			<AnimatedContent distance={24} className="w-full">
				<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
					<div className="flex flex-col items-center gap-4 text-center">
						<h2 className="max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
							<ScrollReveal text={t("piecesTitle")} />
						</h2>
						<p className="max-w-2xl text-base text-muted-foreground">
							{t("piecesCardSubtitle")}
						</p>
					</div>

					<div className="mt-12 grid items-center gap-10 sm:mt-16 lg:grid-cols-[1fr_auto_1fr] lg:gap-12">
						<div className="flex flex-col gap-8">
							{left.map(({ animal, emoji, rank }) => (
								<PieceItem
									key={animal}
									animal={animal}
									emoji={emoji}
									rank={rank}
									align="end"
								/>
							))}
						</div>

						<BoardMockup className="mx-auto w-72 max-w-full shadow-lg" />

						<div className="flex flex-col gap-8">
							{right.map(({ animal, emoji, rank }) => (
								<PieceItem
									key={animal}
									animal={animal}
									emoji={emoji}
									rank={rank}
									align="start"
								/>
							))}
						</div>
					</div>
				</div>
			</AnimatedContent>
		</section>
	)
}
