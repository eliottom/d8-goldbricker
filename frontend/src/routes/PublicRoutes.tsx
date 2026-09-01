import { Route, Routes } from "react-router-dom"

import Auth from "@/pages/Auth"
import Landing from "@/pages/Landing"
import NotFound from "@/pages/NotFound"
import DashMembership from "@/pages/dashboard/Membership"
import DashOverview from "@/pages/dashboard/Overview"
import DashSettings from "@/pages/dashboard/Settings"
import UserShell from "@/pages/dashboard/UserShell"

export default function PublicRoutes() {
	return (
		<Routes>
			<Route index element={<Landing />} />
			<Route path="login" element={<Auth />} />
			<Route path="dashboard" element={<UserShell />}>
				<Route index element={<DashOverview />} />
				<Route path="membership" element={<DashMembership />} />
				<Route path="settings" element={<DashSettings />} />
			</Route>
			<Route path="*" element={<NotFound />} />
		</Routes>
	)
}
