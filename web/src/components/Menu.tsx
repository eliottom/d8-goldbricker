import { useState } from "react"
import { useI18n } from "../i18n"

interface MenuProps {
	onJoin: (room: string, name: string) => void
}

export function Menu({ onJoin }: MenuProps) {
	const { t } = useI18n()
	const [name, setName] = useState("")
	const [room, setRoom] = useState("")

	return (
		<section className="panel p-7 max-w-[560px] w-full">
			<h2 className="m-0 mb-1 text-lg font-semibold">{t("menu.heading")}</h2>
			<p className="m-0 mb-6 text-sm text-white/60">{t("menu.desc")}</p>
			<label className="block text-xs text-white/60 mb-1.5">{t("menu.nameLabel")}</label>
			<input
				value={name}
				onChange={(e) => setName(e.target.value)}
				placeholder={t("menu.namePlaceholder")}
				className="w-full rounded-xl border border-white/10 bg-[#1e232e] px-3.5 py-3 text-[15px] outline-none focus:border-[#4c9dff]"
			/>
			<label className="block text-xs text-white/60 mb-1.5 mt-4">{t("menu.roomLabel")}</label>
			<input
				value={room}
				onChange={(e) => setRoom(e.target.value)}
				placeholder={t("menu.roomPlaceholder")}
				className="w-full rounded-xl border border-white/10 bg-[#1e232e] px-3.5 py-3 text-[15px] outline-none focus:border-[#4c9dff]"
			/>
			<button
				disabled={!room.trim() || !name.trim()}
				onClick={() => onJoin(room.trim(), name.trim())}
				className="mt-5 w-full rounded-xl bg-[#4c9dff] px-4 py-3.5 text-[15px] font-semibold text-[#08111f] transition hover:brightness-110 disabled:opacity-40"
			>
				{t("menu.enter")} ▶
			</button>
		</section>
	)
}
