import { useEffect, useState } from "react"
import {
	CheckCircle2,
	Eye,
	EyeOff,
	Lightbulb,
	RefreshCw,
	XCircle,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { getLabels } from "./config"
import { useSyncStatusStore } from "./sync-status-store"
import type { SyncNotificationLabels } from "./types"

export function NotificationPopUp({
	labels,
}: {
	labels?: Partial<SyncNotificationLabels>
}) {
	const l = { ...getLabels(), ...labels }
	const phase = useSyncStatusStore((s) => s.phase)
	const progress = useSyncStatusStore((s) => s.progress)
	const message = useSyncStatusStore((s) => s.message)
	const resource = useSyncStatusStore((s) => s.resource)
	const itemsCount = useSyncStatusStore((s) => s.itemsCount)
	const notificationTitle = useSyncStatusStore((s) => s.notificationTitle)
	const notificationTone = useSyncStatusStore((s) => s.notificationTone)
	const startPolling = useSyncStatusStore((s) => s.startPolling)
	const stopPolling = useSyncStatusStore((s) => s.stopPolling)

	const [showDetails, setShowDetails] = useState(false)

	useEffect(() => {
		startPolling()
		return () => stopPolling()
	}, [startPolling, stopPolling])

	const isNotification = notificationTitle != null
	const tone = isNotification ? notificationTone : phase
	const visible = phase !== "idle" || isNotification
	const isRunning = !isNotification && phase === "running"
	const isError = tone === "error"
	const isSuccess = tone === "success"
	const isInfo = tone === "info"

	const title =
		notificationTitle ??
		(isRunning
			? l.syncingPercent(Math.round(progress))
			: isSuccess
				? l.successTitle
				: isError
					? l.errorTitle
					: "")

	const hasDetails =
		!isNotification && (itemsCount > 0 || !!message || !!resource)

	return (
		<div
			className={cn(
				"pointer-events-none fixed inset-x-0 top-3 z-[60] flex justify-center px-4",
				"transition-all duration-300 ease-out",
				visible ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0",
			)}
			aria-hidden={!visible}
		>
			<div
				role={isNotification && isError ? "alert" : "status"}
				aria-live={isNotification && isError ? "assertive" : "polite"}
				className={cn(
					// ponytail: idle popup is opacity-0 but still mounted at z-[60] —
					// without this it swallows clicks on the navbar underneath it.
					visible ? "pointer-events-auto" : "pointer-events-none",
					"flex w-full max-w-md items-center gap-3",
					"rounded-2xl border bg-card/50 py-2 pr-2 pl-3 shadow-lg backdrop-blur-md",
					"supports-[backdrop-filter]:bg-card/30",
				)}
			>
				<div
					className={cn(
						"flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
						isRunning && "bg-primary/10 text-primary",
						isSuccess &&
							"bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
						isError && "bg-destructive/10 text-destructive",
						isInfo && "bg-primary/10 text-primary",
					)}
				>
					{isRunning && <RefreshCw className="h-4 w-4 animate-spin" />}
					{isSuccess && <CheckCircle2 className="h-4 w-4" />}
					{isError && <XCircle className="h-4 w-4" />}
					{isInfo && <Lightbulb className="h-4 w-4" />}
				</div>

				<div className="min-w-0 flex-1">
					<span className="truncate text-sm font-medium">{title}</span>

					<div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
						<div
							className={cn(
								"h-full rounded-full transition-[width] duration-500 ease-out",
								isError
									? "bg-destructive"
									: isSuccess
										? "bg-emerald-500"
										: "bg-primary",
							)}
							style={{
								width: `${isRunning ? Math.max(3, Math.min(100, progress)) : 100}%`,
							}}
						/>
					</div>

					<div
						className={cn(
							"grid transition-all duration-300 ease-out",
							showDetails
								? "mt-1.5 grid-rows-[1fr] opacity-100"
								: "grid-rows-[0fr] opacity-0",
						)}
					>
						<div className="min-w-0 overflow-hidden">
							{!isNotification && itemsCount > 0 && (
								<p className="text-[11px] tabular-nums text-muted-foreground">
									{l.items(itemsCount)}
								</p>
							)}
							{!isNotification && resource && (
								<p
									className="truncate text-[11px] text-muted-foreground"
									title={resource}
								>
									{resource}
								</p>
							)}
							{!isNotification && message && (
								<p
									className="truncate text-[11px] text-muted-foreground"
									title={message}
								>
									{message}
								</p>
							)}
						</div>
					</div>
				</div>

				<Button
					variant="ghost"
					size="icon"
					className="h-7 w-7 shrink-0 rounded-full text-muted-foreground"
					onClick={() => setShowDetails((v) => !v)}
					disabled={!hasDetails}
					aria-expanded={showDetails}
					aria-label={showDetails ? l.hideDetailsAria : l.showDetailsAria}
					title={showDetails ? l.hideDetailsAria : l.showDetailsAria}
				>
					{showDetails ? (
						<EyeOff className="h-4 w-4" />
					) : (
						<Eye className="h-4 w-4" />
					)}
				</Button>
			</div>
		</div>
	)
}
