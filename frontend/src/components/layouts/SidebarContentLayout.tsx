import type { ReactNode } from "react"

export default function SidebarContentLayout({
	sidebar,
	children,
}: {
	sidebar: ReactNode
	children: ReactNode
}) {
	return (
		<div className="grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
			<aside className="min-w-0">
				<div className="md:sticky md:top-20">{sidebar}</div>
			</aside>
			<main className="min-w-0">{children}</main>
		</div>
	)
}
