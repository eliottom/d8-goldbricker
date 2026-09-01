import { ShieldCheck, Users as UsersIcon } from "lucide-react"
import { useSearchParams } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n"
import Admins from "@/pages/admin/Admins"
import Members from "@/pages/admin/Members"

type View = "users" | "administrators"

export default function Users() {
	const { t } = useI18n()
	const [searchParams, setSearchParams] = useSearchParams()
	const view: View =
		searchParams.get("view") === "administrators" ? "administrators" : "users"

	const selectView = (next: View) => {
		setSearchParams(next === "users" ? {} : { view: next }, { replace: true })
	}

	return (
		<div className="mx-auto grid max-w-7xl gap-6 md:grid-cols-[12rem_minmax(0,1fr)]">
			<aside>
				<nav
					className="flex gap-2 overflow-x-auto md:sticky md:top-20 md:flex-col"
					aria-label={t("adminUsersNavigation")}
				>
					<Button
						variant={view === "users" ? "secondary" : "ghost"}
						className="shrink-0 justify-start"
						onClick={() => selectView("users")}
					>
						<UsersIcon data-icon="inline-start" />
						{t("adminMembers")}
					</Button>
					<Button
						variant={view === "administrators" ? "secondary" : "ghost"}
						className="shrink-0 justify-start"
						onClick={() => selectView("administrators")}
					>
						<ShieldCheck data-icon="inline-start" />
						{t("adminAdmins")}
					</Button>
				</nav>
			</aside>
			<div className="min-w-0">
				{view === "administrators" ? <Admins /> : <Members />}
			</div>
		</div>
	)
}
