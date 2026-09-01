import { useState } from "react"
import { useReducedMotion } from "motion/react"

import { useI18n } from "@/i18n"
import { useAuth } from "@/lib/auth"
import AnimatedContent from "@/components/reactbits/AnimatedContent"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AppearanceCard } from "@/components/AppearanceCard"
import BackgroundSettingsCard from "@/components/BackgroundSettingsCard"
import CutInSettingsCard from "@/components/CutInSettingsCard"
import SiteSettingsCard from "@/components/SiteSettingsCard"
import { buttonVariants } from "@/components/ui/button"
import SidebarContentLayout from "@/components/layouts/SidebarContentLayout"

const SECTIONS = [
	["site", "siteSettings"],
	["account", "accountInfo"],
	["appearance", "appearance"],
	["background", "backgroundSettings"],
	["cut-in", "cutInSettings"],
] as const

export default function Settings() {
	const { t } = useI18n()
	const { user } = useAuth()
	const prefersReducedMotion = useReducedMotion()
	const [selectedSection, setSelectedSection] = useState(
		() => window.location.hash.slice(1) || "site",
	)

	const scrollTo = (id: string) => {
		setSelectedSection(id)
		window.history.replaceState(null, "", `#${id}`)
		document.getElementById(id)?.scrollIntoView({
			behavior: prefersReducedMotion ? "auto" : "smooth",
			block: "start",
		})
	}

	return (
		<div className="mx-auto flex max-w-7xl flex-col gap-6">
			<div>
				<h2 className="text-2xl font-bold">{t("settingsTitle")}</h2>
				<p className="text-muted-foreground">{t("settingsSubtitle")}</p>
			</div>

			<SidebarContentLayout
				sidebar={
					<nav
						aria-label={t("settingsTitle")}
					>
						<ol className="flex flex-col gap-2">
							{SECTIONS.map(([id, label], index) => (
								<li
									key={id}
									className="overflow-hidden rounded-md border p-1"
								>
									<a
										href={`#${id}`}
										className={buttonVariants({
											variant:
												selectedSection === id ? "secondary" : "ghost",
											className: "min-h-11 w-full justify-start px-2",
										})}
										aria-current={
											selectedSection === id ? "location" : undefined
										}
										onClick={(event) => {
											event.preventDefault()
											scrollTo(id)
										}}
									>
										<span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
											{index + 1}
										</span>
										<span className="truncate">{t(label)}</span>
									</a>
								</li>
							))}
						</ol>
					</nav>
				}
			>
				<div className="flex min-w-0 flex-col gap-6">
					<AnimatedContent>
						<section id="site" className="scroll-mt-20">
							<SiteSettingsCard />
						</section>
					</AnimatedContent>

					<AnimatedContent>
						<section id="account" className="scroll-mt-20">
							<Card>
								<CardHeader>
									<CardTitle>{t("accountInfo")}</CardTitle>
									<CardDescription>{user?.email ?? "\u2014"}</CardDescription>
								</CardHeader>
								<CardContent className="flex flex-col gap-3 text-sm">
									<div className="flex items-center justify-between">
										<span className="text-muted-foreground">{t("displayName")}</span>
										<span className="font-medium">{user?.display_name}</span>
									</div>
									<div className="flex items-center justify-between">
										<span className="text-muted-foreground">{t("roleLabel")}</span>
										<Badge variant="vip">{t("roleAdmin")}</Badge>
									</div>
								</CardContent>
							</Card>
						</section>
					</AnimatedContent>

					<AnimatedContent>
						<section id="appearance" className="scroll-mt-20">
							<AppearanceCard />
						</section>
					</AnimatedContent>

					<AnimatedContent>
						<section id="background" className="scroll-mt-20">
							<BackgroundSettingsCard />
						</section>
					</AnimatedContent>

					<AnimatedContent>
						<section id="cut-in" className="scroll-mt-20">
							<CutInSettingsCard />
						</section>
					</AnimatedContent>
				</div>
			</SidebarContentLayout>
		</div>
	)
}
