import { Navigate, Route, Routes, useLocation } from "react-router-dom"

import NotFound from "@/pages/NotFound"
import AdminShell from "@/pages/admin/AdminShell"
import AdminLogin from "@/pages/admin/Login"
import AdminOverview from "@/pages/admin/Overview"
import AdminPageBuilder from "@/pages/admin/PageBuilder"
import AdminSettings from "@/pages/admin/Settings"
import AdminUsers from "@/pages/admin/Users"

function LegacyPageBuilderRedirect() {
	const { search } = useLocation()
	return <Navigate to={`/admin/page-builder${search}`} replace />
}

export default function AdminRoutes() {
	return (
		<Routes>
			<Route path="login" element={<AdminLogin />} />
			<Route element={<AdminShell />}>
				<Route index element={<AdminOverview />} />
				<Route path="page-builder" element={<AdminPageBuilder />} />
				<Route
					path="landing-layout"
					element={<LegacyPageBuilderRedirect />}
				/>
				<Route path="users" element={<AdminUsers />} />
				<Route path="members" element={<Navigate to="/admin/users" replace />} />
				<Route
					path="admins"
					element={<Navigate to="/admin/users?view=administrators" replace />}
				/>
				<Route
					path="project-info"
					element={
						<Navigate to="/admin/page-builder?block=project-info" replace />
					}
				/>
				<Route
					path="help"
					element={<Navigate to="/admin/page-builder?block=credits" replace />}
				/>
				<Route path="setting" element={<AdminSettings />} />
				<Route path="settings" element={<Navigate to="/admin/setting" replace />} />
			</Route>
			<Route path="*" element={<NotFound />} />
		</Routes>
	)
}
