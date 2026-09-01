import { RotateCcw, Trash2 } from "lucide-react"
import { useEffect, useState } from "react"

import { useSiteSettings } from "@/components/SiteSettings"
import { showNotification } from "@/components/sync-notification"
import { Button } from "@/components/ui/button"
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card"
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useI18n } from "@/i18n"
import { DICTS, LANGS, type Lang } from "@/i18n/translations"
import {
	api,
	type LandingCopy,
	type LandingSectionId,
} from "@/lib/api"
import { cn } from "@/lib/utils"

export type LandingContentSection = "header" | LandingSectionId | "footer"

export const LANDING_BLOCK_LABELS: Record<LandingContentSection, string> = {
	header: "landingLayoutHeader",
	hero: "landingLayoutHero",
	features: "landingLayoutFeatures",
	pieces: "landingLayoutPieces",
	"project-info": "landingLayoutProjectInfo",
	stack: "landingLayoutStack",
	credits: "landingLayoutCredits",
	play: "landingLayoutPlay",
	faq: "landingLayoutFaq",
	footer: "landingLayoutFooter",
}

const COPY_KEYS: Record<LandingContentSection, readonly string[]> = {
	header: [
		"navDashboard",
		"navAdmin",
		"signIn",
		"signOut",
	],
	hero: [
		"heroBadge",
		"heroTitle",
		"heroSubtitle",
		"heroCtaPlay",
		"heroCtaLearn",
		"piecesEyebrow",
	],
	features: [
		"featLocalTitle",
		"featLocalDesc",
		"featAiTitle",
		"featAiDesc",
		"featOnlineTitle",
		"featOnlineDesc",
		"feat3dTitle",
		"feat3dDesc",
		"featRulesTitle",
		"featRulesDesc",
	],
	pieces: [
		"piecesTitle",
		"piecesCardSubtitle",
		"pieceElephantName",
		"pieceElephantDescription",
		"pieceLionName",
		"pieceLionDescription",
		"pieceTigerName",
		"pieceTigerDescription",
		"pieceLeopardName",
		"pieceLeopardDescription",
		"pieceWolfName",
		"pieceWolfDescription",
		"pieceDogName",
		"pieceDogDescription",
		"pieceCatName",
		"pieceCatDescription",
		"pieceRatName",
		"pieceRatDescription",
	],
	"project-info": [
		"projectInfoEyebrow",
		"projectInfoTitle",
		"projectInfoSubtitle",
		"projectInfoCta",
		"projectInfoSpecs",
		"projectInfoEmpty",
		"projectInfoFrontend",
		"projectInfoBackend",
		"projectInfoTechStack",
		"projectInfoArchitecture",
	],
	stack: ["stackEyebrow", "stackTitle", "stackSubtitle", "stackCta"],
	credits: ["creditsTitle", "creditsSubtitle", "creditsEmpty", "developerVisit"],
	play: [
		"playSectionEyebrow",
		"playSectionTitle",
		"playSectionSubtitle",
		"playSectionBenefitModes",
		"playSectionBenefitBoards",
	],
	faq: [
		"faqTitle",
		"faqSubtitle",
		"faqQ1",
		"faqA1",
		"faqQ2",
		"faqA2",
		"faqQ3",
		"faqA3",
		"faqQ4",
		"faqA4",
		"faqQ5",
		"faqA5",
		"faqSupportTitle",
		"faqSupportSubtitle",
		"faqSupportCta",
	],
	footer: [
		"brand",
		"footerNote",
		"footerTagline",
		"footerColNav",
		"footerColProject",
		"footerColAccount",
		"language",
		"theme",
		"light",
		"dark",
	],
}

function copyFor(language: Lang, landingCopy: LandingCopy, keys: readonly string[]) {
	return Object.fromEntries(
		keys.map((key) => [
			key,
			landingCopy[language]?.[key] ?? DICTS[language][key] ?? key,
		]),
	)
}

export default function LandingContentEditor({
	section,
	deleting = false,
	onDelete,
}: {
	section: LandingContentSection
	deleting?: boolean
	onDelete?: () => void
}) {
	const { t } = useI18n()
	const { settings, ready, setSettings } = useSiteSettings()
	const [language, setLanguage] = useState<Lang>("en")
	const keys = COPY_KEYS[section]
	const [form, setForm] = useState(() =>
		copyFor(language, settings.landing_copy, keys),
	)
	const [busy, setBusy] = useState(false)

	useEffect(() => {
		setForm(copyFor(language, settings.landing_copy, keys))
	}, [keys, language, settings.landing_copy])

	const save = async (landingCopy: LandingCopy) => {
		setBusy(true)
		try {
			const result = await api.adminSetSiteSettings({
				...settings,
				landing_copy: landingCopy,
			})
			setSettings(result.settings)
			showNotification("success", t("feedbackSaved"))
		} catch (reason) {
			showNotification(
				"error",
				reason instanceof Error ? reason.message : t("authError"),
			)
		} finally {
			setBusy(false)
		}
	}

	const restore = () => {
		const landingCopy = { ...settings.landing_copy }
		const languageCopy = { ...landingCopy[language] }
		keys.forEach((key) => delete languageCopy[key])
		if (Object.keys(languageCopy).length) landingCopy[language] = languageCopy
		else delete landingCopy[language]
		void save(landingCopy)
	}

	const hasOverrides = keys.some(
		(key) => settings.landing_copy[language]?.[key] !== undefined,
	)

	return (
		<Card>
			<CardHeader className={cn("relative", onDelete && "pr-16")}>
				<CardTitle>{t(LANDING_BLOCK_LABELS[section])}</CardTitle>
				<CardDescription>{t("landingContentSubtitle")}</CardDescription>
				{onDelete ? (
					<Button
						type="button"
						variant="ghost"
						size="icon"
						className="absolute right-4 top-4 size-11 text-destructive hover:text-destructive"
						disabled={deleting}
						aria-label={`${t("remove")}: ${t(LANDING_BLOCK_LABELS[section])}`}
						onClick={onDelete}
					>
						<Trash2 />
					</Button>
				) : null}
			</CardHeader>
			<CardContent className="flex flex-col gap-8">
				<Field>
					<FieldLabel>{t("landingContentLanguage")}</FieldLabel>
					<ToggleGroup
						type="single"
						variant="outline"
						spacing={2}
						value={language}
						className="flex-wrap"
						disabled={busy}
						onValueChange={(value) => value && setLanguage(value as Lang)}
					>
						{LANGS.map((item) => (
							<ToggleGroupItem key={item.code} value={item.code}>
								{item.label}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
				</Field>

				<FieldGroup>
					{keys.map((key) => {
						const id = `landing-copy-${language}-${key}`
						const multiline = /(Desc(ription)?|Subtitle|Note|Empty)$/.test(key)
						const overridden =
							key === "heroTitle" && Boolean(settings.shiny_text.trim())
						return (
							<Field key={key}>
								<FieldLabel htmlFor={id}>{t(key)}</FieldLabel>
								{multiline ? (
									<Textarea
										id={id}
										maxLength={500}
										value={form[key]}
										onChange={(event) =>
											setForm({ ...form, [key]: event.target.value })
										}
									/>
								) : (
									<Input
										id={id}
										maxLength={500}
										value={form[key]}
										onChange={(event) =>
											setForm({ ...form, [key]: event.target.value })
										}
									/>
								)}
								{overridden ? (
									<FieldDescription>
										{t("landingContentHeroTitleOverridden")}
									</FieldDescription>
								) : null}
							</Field>
						)
					})}
				</FieldGroup>
			</CardContent>
			<CardFooter className="justify-between gap-3">
				<Button
					type="button"
					variant="outline"
					disabled={!ready || busy || !hasOverrides}
					onClick={restore}
				>
					<RotateCcw data-icon="inline-start" />
					{t("landingContentRestore")}
				</Button>
				<Button
					type="button"
					disabled={
						!ready ||
						busy ||
						Object.values(form).some((value) => !value.trim())
					}
					onClick={() =>
						void save({
							...settings.landing_copy,
							[language]: {
								...settings.landing_copy[language],
								...form,
							},
						})
					}
				>
					{busy ? t("saving") : t("save")}
				</Button>
			</CardFooter>
		</Card>
	)
}
