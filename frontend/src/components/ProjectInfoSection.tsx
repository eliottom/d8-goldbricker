import {
	Blocks,
	CircleCheck,
	MonitorSmartphone,
	Network,
	Server,
	type LucideIcon,
} from "lucide-react"
import { useEffect, useState } from "react"

import AnimatedContent from "@/components/reactbits/AnimatedContent"
import { useLandingText } from "@/components/SiteSettings"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
	api,
	type ProjectInfo,
	type ProjectInfoCategory,
} from "@/lib/api"
import { cn } from "@/lib/utils"

const CATEGORIES = [
	{ id: "frontend", label: "projectInfoFrontend", icon: MonitorSmartphone },
	{ id: "backend", label: "projectInfoBackend", icon: Server },
	{ id: "tech-stack", label: "projectInfoTechStack", icon: Blocks },
	{
		id: "system-architecture",
		label: "projectInfoArchitecture",
		icon: Network,
	},
] satisfies {
	id: ProjectInfoCategory
	label: string
	icon: LucideIcon
}[]

function DottedCorner({ className }: { className: string }) {
	return (
		<div
			aria-hidden="true"
			className={cn(
				"absolute size-24 [background-image:radial-gradient(var(--border)_1.5px,transparent_1.5px)] [background-size:8px_8px]",
				className,
			)}
		/>
	)
}

export default function ProjectInfoSection() {
	const t = useLandingText()
	const [items, setItems] = useState<ProjectInfo[]>([])
	const [loaded, setLoaded] = useState(false)

	useEffect(() => {
		api
			.projectInfo()
			.then((result) => setItems(result.items))
			.catch(() => setItems([]))
			.finally(() => setLoaded(true))
	}, [])

	const stats: Array<{ key: string; value: number; label: string }> = [
		...CATEGORIES.map((category) => ({
			key: category.id as string,
			value: items.filter((item) => item.category === category.id).length,
			label: t(category.label),
		})),
		{ key: "total", value: items.length, label: t("projectInfoSpecs") },
	]

	return (
		<section
			id="project-info"
			className="scroll-mt-16 bg-muted py-8 sm:py-16 lg:py-24"
		>
			<AnimatedContent distance={24} className="w-full">
				<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
					<div className="flex gap-6 max-lg:flex-col lg:items-center lg:justify-between">
						<div className="min-w-0">
							<Badge
								variant="outline"
								className="h-auto rounded-full bg-background text-sm font-normal"
							>
								{t("projectInfoEyebrow")}
							</Badge>
							<h2 className="mt-5 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
								{t("projectInfoTitle")}
							</h2>
							<p className="mt-4 max-w-3xl text-base text-muted-foreground">
								{t("projectInfoSubtitle")}
							</p>
						</div>
						<a
							href="#stack"
							className={cn(buttonVariants(), "h-10 shrink-0 self-start px-5 lg:self-auto")}
						>
							{t("projectInfoCta")}
						</a>
					</div>

					<div className="mt-12 grid items-center gap-10 sm:mt-16 lg:grid-cols-2 lg:gap-12">
						<div className="relative px-6 py-6">
							<DottedCorner className="left-0 top-0" />
							<DottedCorner className="bottom-0 right-0" />
							<div className="relative min-h-[22rem] overflow-hidden rounded-2xl border bg-background p-6 shadow-sm">
								{!loaded ? (
									<div
										className="flex flex-col gap-3"
										role="status"
										aria-busy="true"
										aria-label={t("loading")}
									>
										{Array.from({ length: 6 }, (_, index) => (
											<Skeleton key={index} className="h-10 rounded-md" />
										))}
									</div>
								) : items.length === 0 ? (
									<p className="text-sm text-muted-foreground">
										{t("projectInfoEmpty")}
									</p>
								) : (
									<ul className="flex flex-col divide-y">
										{items.slice(0, 7).map((item) => (
											<li
												key={item.id}
												className="flex min-w-0 flex-col gap-1 py-3 first:pt-0 last:pb-0"
											>
												<span className="truncate text-sm font-medium">
													{item.title}
												</span>
												<span className="line-clamp-1 text-xs text-muted-foreground">
													{item.content}
												</span>
											</li>
										))}
									</ul>
								)}
							</div>
						</div>

						<ul className="flex flex-col gap-4">
							{stats.map((stat) => (
								<li
									key={stat.key}
									className="flex items-center gap-4 rounded-xl border bg-background px-6 py-5"
								>
									<CircleCheck
										className="size-5 shrink-0 text-muted-foreground"
										aria-hidden="true"
									/>
									<span className="text-xl font-semibold tabular-nums">
										{stat.value}
									</span>
									<span className="text-sm text-muted-foreground">
										{stat.label}
									</span>
								</li>
							))}
						</ul>
					</div>
				</div>
			</AnimatedContent>
		</section>
	)
}
