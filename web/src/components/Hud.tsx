import { useI18n } from "../i18n"

interface HudProps {
	statusText: string
	statusTone: "mine" | "theirs" | "none"
	winnerText: string | null
	moveCount: number
	hintText: string | null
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
	statusTone,
	winnerText,
	moveCount,
	hintText,
	onRematch,
	onBack,
	canRematch,
}: HudProps) {
	const { t } = useI18n()
	return (
		<div className="hud">
			<div className={`badge status ${winnerText ? "" : `tone-${statusTone}`}`}>
				<span>{winnerText ?? statusText}</span>
			</div>

			{hintText ? <div className="hint-text">{hintText}</div> : null}

			<div className="row">
				<span className="badge">
					{t("moves")}: {moveCount}
				</span>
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
