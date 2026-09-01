import { Navigate, Outlet } from "react-router-dom"
import { CreditCard, LayoutDashboard, Settings } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { useI18n } from "@/i18n"
import { DashboardLayout, type NavItem } from "@/components/layouts/DashboardLayout"

/** Route element for /dashboard/* — guards auth then renders the sidebar shell. */
export default function UserShell() {
	const { user, loading } = useAuth()
	const { t } = useI18n()

	if (!loading && !user) return <Navigate to="/login" replace />

	const nav: NavItem[] = [
		{ to: "/dashboard", label: t("dashOverview"), icon: LayoutDashboard, end: true },
		{ to: "/dashboard/membership", label: t("dashMembership"), icon: CreditCard },
		{ to: "/dashboard/settings", label: t("dashSettings"), icon: Settings },
	]

	return (
		<DashboardLayout title={t("navDashboard")} nav={nav}>
			<Outlet />
		</DashboardLayout>
	)
}
