import { Link, useLocation } from "react-router-dom"

import { FooterCustomize } from "@/components/Controls"
import Logo from "@/components/shadcn-studio/logo"
import { useLandingText, useSiteSettings } from "@/components/SiteSettings"
import { Separator } from "@/components/ui/separator"
import { useI18n } from "@/i18n"
import type { LandingSectionId } from "@/lib/api"

const NAV_COLUMN: LandingSectionId[] = ["hero", "features", "pieces", "play"]
const PROJECT_COLUMN: LandingSectionId[] = [
	"project-info",
	"stack",
	"credits",
	"faq",
]

export default function SiteFooter() {
	const t = useLandingText()
	const { lang, setLang, langs, t: translate } = useI18n()
	const { settings } = useSiteSettings()
	const { pathname } = useLocation()

	const items = settings.header_navigation.filter((item) => item.visible)
	const href = (value: string) =>
		value.startsWith("#") && pathname !== "/" ? `/${value}` : value
	const column = (ids: LandingSectionId[]) =>
		ids
			.map((id) => items.find((item) => item.id === id))
			.filter((item): item is NonNullable<typeof item> => Boolean(item))

	return (
		<footer id="footer" className="border-t">
			<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
				<div className="grid gap-10 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
					<div className="flex flex-col items-start gap-5">
						<Link to="/" aria-label={t("brand")}>
							<Logo />
						</Link>
						<p className="max-w-xs text-sm leading-6 text-muted-foreground">
							{t("footerTagline")}
						</p>
						<FooterCustomize />
					</div>

					<nav aria-label={t("footerColNav")}>
						<h2 className="text-base font-semibold">{t("footerColNav")}</h2>
						<ul className="mt-5 flex flex-col gap-3">
							{column(NAV_COLUMN).map((item) => (
								<li key={item.id}>
									<a
										href={href(item.href)}
										className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
									>
										{item.labels[lang]}
									</a>
								</li>
							))}
						</ul>
					</nav>

					<nav aria-label={t("footerColProject")}>
						<h2 className="text-base font-semibold">{t("footerColProject")}</h2>
						<ul className="mt-5 flex flex-col gap-3">
							{column(PROJECT_COLUMN).map((item) => (
								<li key={item.id}>
									<a
										href={href(item.href)}
										className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
									>
										{item.labels[lang]}
									</a>
								</li>
							))}
						</ul>
					</nav>

					<nav aria-label={translate("language")}>
						<h2 className="text-base font-semibold">{translate("language")}</h2>
						<ul className="mt-5 flex flex-col gap-3">
							{langs.map((language) => (
								<li key={language.code}>
									<button
										type="button"
										onClick={() => setLang(language.code)}
										aria-current={language.code === lang ? "true" : undefined}
										className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline aria-[current]:font-medium aria-[current]:text-foreground"
									>
										{language.label}
									</button>
								</li>
							))}
						</ul>
					</nav>
				</div>

				<Separator className="my-10" />

				<p className="text-center text-sm text-muted-foreground">
					©{new Date().getFullYear()} {t("brand")}. {t("footerNote")}
				</p>
			</div>
		</footer>
	)
}
