import { useI18n } from "../i18n"

interface HudProps {
	statusText: string
	winnerText: string | null
	moveCount: number
	hintText: string | null
	view: "2d" | "3d"
	setView: (v: "2d" | "3d") => void
	onRematch: () => void
	onBack: () => void
	canRematch: boolean
}

function LanguageChips() {
	const { lang, setLang, langs } = useI18n()
	return (
		<div className="row">
			{langs.map((l) => (
				<button
					key={l.code}
					className={`chip ${lang === l.code ? "active" : ""}`}
					onClick={() => setLang(l.code)}
				>
					{l.label}
				</button>
			))}
		</div>
	)
}

export default function Hud({
	statusText,
	winnerText,
	moveCount,
	hintText,
	view,
	setView,
	onRematch,
	onBack,
	canRematch,
}: HudProps) {
	const { t } = useI18n()
	return (
		<div className="hud">
			<div className="badge">
				<span>{winnerText ?? statusText}</span>
			</div>

			{hintText ? <div className="hint-text">{hintText}</div> : null}

			<div className="row">
				<span className="badge">
					{t("moves")}: {moveCount}
				</span>
			</div>

			<div>
				<label>{t("view")}</label>
				<div className="row">
					<button
						className={`chip ${view === "2d" ? "active" : ""}`}
						onClick={() => setView("2d")}
					>
						{t("view2d")}
					</button>
					<button
						className={`chip ${view === "3d" ? "active" : ""}`}
						onClick={() => setView("3d")}
					>
						{t("view3d")}
					</button>
				</div>
			</div>

			<div>
				<label>{t("language")}</label>
				<LanguageChips />
			</div>

			<div className="row">
				<button className="primary" onClick={onRematch} disabled={!canRematch}>
					{t("rematch")}
				</button>
				<button onClick={onBack}>{t("back")}</button>
			</div>
		</div>
	)
}
