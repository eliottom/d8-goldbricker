import { Moon, Sun } from "lucide-react"
import { useI18n } from "@/i18n"
import { useTheme } from "@/lib/theme"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { LanguageSelect } from "@/components/Controls"

/** Shared appearance settings (theme + language) used on both settings pages. */
export function AppearanceCard() {
	const { t } = useI18n()
	const { theme, setTheme } = useTheme()
	return (
		<Card>
			<CardHeader>
				<CardTitle>{t("appearance")}</CardTitle>
				<CardDescription>{t("appearanceDesc")}</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-5">
				<div className="flex flex-col gap-2">
					<Label>{t("theme")}</Label>
					<div className="flex gap-2">
						<Button
							variant={theme === "light" ? "default" : "outline"}
							size="sm"
							onClick={() => setTheme("light")}
						>
							<Sun className="h-4 w-4" /> {t("light")}
						</Button>
						<Button
							variant={theme === "dark" ? "default" : "outline"}
							size="sm"
							onClick={() => setTheme("dark")}
						>
							<Moon className="h-4 w-4" /> {t("dark")}
						</Button>
					</div>
				</div>
				<div className="flex flex-col gap-2">
					<Label>{t("language")}</Label>
					<LanguageSelect />
				</div>
			</CardContent>
		</Card>
	)
}
