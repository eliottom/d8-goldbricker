export type SyncPhase = "idle" | "running" | "success" | "error"
export type NotificationTone = "info" | "success" | "error"

export type SyncSnapshot = {
	phase: SyncPhase
	runId: number | null
	progress: number
	message: string | null
	resource: string | null
	itemsCount: number
}

export type SyncStatusSource = () => Promise<SyncSnapshot>

export type SyncNotificationLabels = {
	syncingPercent: (percent: number) => string
	successTitle: string
	errorTitle: string
	items: (count: number) => string
	showDetailsAria: string
	hideDetailsAria: string
}

export type SyncNotificationConfig = {
	source: SyncStatusSource
	intervals?: Partial<{ runningMs: number; idleMs: number; autoDismissMs: number }>
	labels?: Partial<SyncNotificationLabels>
}
