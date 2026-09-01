import { Route, Routes, useLocation } from "react-router-dom"

import Navbar from "@/components/Navbar"
import { SystemBackground } from "@/components/SystemBackground"
import { NotificationPopUp } from "@/components/sync-notification"
import AdminRoutes from "@/routes/AdminRoutes"
import PublicRoutes from "@/routes/PublicRoutes"

export default function App() {
	const { pathname } = useLocation()
	const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/")

	return (
		<div className="relative min-h-screen text-foreground">
			{isAdminRoute ? null : <SystemBackground />}
			<NotificationPopUp />
			<div className={isAdminRoute ? "relative z-10 min-h-screen" : "relative z-10 min-h-screen pt-16"}>
				{isAdminRoute ? null : <Navbar />}
				<Routes>
					<Route path="/admin/*" element={<AdminRoutes />} />
					<Route path="/*" element={<PublicRoutes />} />
				</Routes>
			</div>
		</div>
	)
}
