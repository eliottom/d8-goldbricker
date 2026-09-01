// Tiny fetch wrapper around the FastAPI membership API.
// Base URL is same-origin (vite proxies /api -> :8000 in dev).

export interface Membership {
	plan_code: string
	plan_name: string
	status: string
	expires_at: string | null
	auto_renew: boolean
	benefits: string[]
}

export interface User {
	id: number
	email: string | null
	display_name: string
	role: string
	created_at?: string
	last_login_at?: string | null
}

export interface AuthResult {
	token: string
	user: User
	membership: Membership
}

export interface Plan {
	code: string
	name: string
	price_cents: number
	currency: string
	duration_days: number | null
	benefits: string[]
}

let authToken: string | null =
	typeof localStorage !== "undefined" ? localStorage.getItem("jungle.token") : null

export function setToken(token: string | null): void {
	authToken = token
	if (typeof localStorage === "undefined") return
	if (token) localStorage.setItem("jungle.token", token)
	else localStorage.removeItem("jungle.token")
}

export function getToken(): string | null {
	return authToken
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
		...(options.headers as Record<string, string>),
	}
	if (authToken) headers.Authorization = `Bearer ${authToken}`
	const res = await fetch(`/api${path}`, { ...options, headers })
	if (!res.ok) {
		let detail = res.statusText
		try {
			const body = await res.json()
			detail = body.detail ?? detail
		} catch {
			/* ignore */
		}
		throw new ApiError(detail, res.status)
	}
	return (await res.json()) as T
}

export class ApiError extends Error {
	status: number
	constructor(message: string, status: number) {
		super(message)
		this.status = status
	}
}

export const api = {
	register: (email: string, password: string, display_name: string) =>
		request<AuthResult>("/auth/register", {
			method: "POST",
			body: JSON.stringify({ email, password, display_name }),
		}),
	login: (email: string, password: string) =>
		request<AuthResult>("/auth/login", {
			method: "POST",
			body: JSON.stringify({ email, password }),
		}),
	adminLogin: (email: string, password: string) =>
		request<AuthResult>("/auth/admin/login", {
			method: "POST",
			body: JSON.stringify({ email, password }),
		}),
	google: (id_token: string) =>
		request<AuthResult>("/auth/google", {
			method: "POST",
			body: JSON.stringify({ id_token }),
		}),
	me: () => request<{ user: User; membership: Membership }>("/auth/me"),
	plans: () => request<{ plans: Plan[] }>("/plans"),
	membership: () =>
		request<{ membership: Membership; days_until_expiry: number | null }>("/membership"),
	subscribe: (plan_code: string) =>
		request<{ membership: Membership }>("/membership/subscribe", {
			method: "POST",
			body: JSON.stringify({ plan_code }),
		}),
	dashboard: () => request<DashboardData>("/dashboard"),
	adminOverview: () => request<AdminOverview>("/admin/overview"),
	adminMembers: () => request<{ members: AdminMember[] }>("/admin/members"),
	adminAccounts: () => request<{ admins: AdminAccount[] }>("/admin/admins"),
	adminAccountCreate: (input: AdminAccountCreateInput) =>
		request<{ admin: AdminAccount }>("/admin/admins", {
			method: "POST",
			body: JSON.stringify(input),
		}),
	adminAccountUpdate: (id: number, input: AdminAccountUpdateInput) =>
		request<{ admin: AdminAccount }>(`/admin/admins/${id}`, {
			method: "PUT",
			body: JSON.stringify(input),
		}),
	adminAccountDelete: (id: number) =>
		request<{ ok: boolean }>(`/admin/admins/${id}`, { method: "DELETE" }),
	adminSetPlan: (userId: number, plan_code: string) =>
		request<{ membership: Membership }>(`/admin/members/${userId}/plan`, {
			method: "POST",
			body: JSON.stringify({ plan_code }),
		}),
	// Help / FAQ content (shown in the nav Help dialog). Public read + admin CRUD.
	help: () => request<{ items: HelpItem[] }>("/help"),
	adminHelpList: () => request<{ items: HelpItem[] }>("/admin/help"),
	adminHelpCreate: (input: HelpItemInput) =>
		request<{ item: HelpItem }>("/admin/help", {
			method: "POST",
			body: JSON.stringify(input),
		}),
	adminHelpUpdate: (id: number, input: HelpItemInput) =>
		request<{ item: HelpItem }>(`/admin/help/${id}`, {
			method: "PUT",
			body: JSON.stringify(input),
		}),
	adminHelpDelete: (id: number) =>
		request<{ ok: boolean }>(`/admin/help/${id}`, { method: "DELETE" }),
	credits: () => request<{ developers: Developer[] }>("/credits"),
	adminDevelopers: () =>
		request<{ developers: Developer[] }>("/admin/developers"),
	adminDeveloperCreate: (input: DeveloperInput) =>
		request<{ developer: Developer }>("/admin/developers", {
			method: "POST",
			body: JSON.stringify(input),
		}),
	adminDeveloperUpdate: (id: number, input: DeveloperInput) =>
		request<{ developer: Developer }>(`/admin/developers/${id}`, {
			method: "PUT",
			body: JSON.stringify(input),
		}),
	adminDeveloperDelete: (id: number) =>
		request<{ ok: boolean }>(`/admin/developers/${id}`, { method: "DELETE" }),
	projectInfo: () => request<{ items: ProjectInfo[] }>("/project-info"),
	adminProjectInfo: () =>
		request<{ items: ProjectInfo[] }>("/admin/project-info"),
	adminProjectInfoCreate: (input: ProjectInfoInput) =>
		request<{ item: ProjectInfo }>("/admin/project-info", {
			method: "POST",
			body: JSON.stringify(input),
		}),
	adminProjectInfoUpdate: (id: number, input: ProjectInfoInput) =>
		request<{ item: ProjectInfo }>(`/admin/project-info/${id}`, {
			method: "PUT",
			body: JSON.stringify(input),
		}),
	adminProjectInfoDelete: (id: number) =>
		request<{ ok: boolean }>(`/admin/project-info/${id}`, {
			method: "DELETE",
		}),
	gameEffects: () => request<GameEffects>("/game-effects"),
	siteSettings: () => request<{ settings: SiteSettings }>("/site-settings"),
	adminSetSiteSettings: (input: SiteSettings) =>
		request<{ settings: SiteSettings }>("/admin/site-settings", {
			method: "PUT",
			body: JSON.stringify(input),
		}),
	adminSetLandingSectionOrder: (landing_section_order: LandingSectionId[]) =>
		request<{ settings: SiteSettings }>("/admin/site-settings/landing-order", {
			method: "PUT",
			body: JSON.stringify({ landing_section_order }),
		}),
	adminSetShapeGridBackground: (input: ShapeGridSettings) =>
		request<{ background: ShapeGridSettings }>("/admin/game-effects/background", {
			method: "PUT",
			body: JSON.stringify(input),
		}),
	adminSetCutInDuration: (seconds: number) =>
		request<GameEffects>("/admin/game-effects/duration", {
			method: "PUT",
			body: JSON.stringify({ seconds }),
		}),
	adminCutInTextCreate: (input: CutInTextInput) =>
		request<{ item: CutInText }>("/admin/game-effects/texts", {
			method: "POST",
			body: JSON.stringify(input),
		}),
	adminCutInTextUpdate: (id: number, input: CutInTextInput) =>
		request<{ item: CutInText }>(`/admin/game-effects/texts/${id}`, {
			method: "PUT",
			body: JSON.stringify(input),
		}),
	adminCutInTextDelete: (id: number) =>
		request<{ ok: boolean }>(`/admin/game-effects/texts/${id}`, {
			method: "DELETE",
		}),
}

export interface Stats {
	games_played: number
	wins: number
	win_rate: number
	avg_moves: number
}

export interface Payment {
	id: number
	amount_cents: number
	currency: string
	status: string
	provider: string
	created_at?: string
}

export interface DashboardData {
	user: User
	membership: Membership
	days_until_expiry: number | null
	stats: Stats
	payments: Payment[]
}

export interface AdminOverview {
	total_members: number
	active_by_plan: Record<string, number>
	revenue_cents: number
	games_recorded: number
}

export interface AdminMember {
	id: number
	email: string | null
	display_name: string
	role: string
	created_at?: string
	last_login_at?: string | null
	plan_code: string
}

export interface AdminAccount {
	id: number
	email: string
	display_name: string
	created_at?: string
	last_login_at?: string | null
}

export interface AdminAccountCreateInput {
	email: string
	display_name: string
	password: string
}

export interface AdminAccountUpdateInput {
	email: string
	display_name: string
	password?: string
}

export interface HelpItem {
	id: number
	title: string
	body: string
	category: string
	sort_order: number
	updated_at?: string
}

export interface HelpItemInput {
	title: string
	body: string
	category?: string
	sort_order?: number
}

export interface Developer {
	id: number
	name: string
	role: string
	bio: string
	url: string
	sort_order: number
	updated_at?: string
}

export interface DeveloperInput {
	name: string
	role: string
	bio?: string
	url?: string
	sort_order?: number
}

export type ProjectInfoCategory =
	| "frontend"
	| "backend"
	| "tech-stack"
	| "system-architecture"

export interface ProjectInfo {
	id: number
	category: ProjectInfoCategory
	title: string
	content: string
	percentage: number
	sort_order: number
	updated_at?: string
}

export interface ProjectInfoInput {
	category: ProjectInfoCategory
	title: string
	content: string
	percentage: number
	sort_order?: number
}

export interface SiteSettings {
	webapp_title: string
	header_title: string
	shiny_text: string
	shiny_base_color: string
	shiny_highlight_color: string
	shiny_speed_seconds: number
	shiny_disabled: boolean
	header_navigation: HeaderNavigationItem[]
	landing_section_order: LandingSectionId[]
	landing_copy: LandingCopy
}

export type LandingLocale = "en" | "zh-TW" | "zh-CN" | "ja"
export type LandingCopy = Partial<
	Record<LandingLocale, Record<string, string>>
>

export interface HeaderNavigationItem {
	id: string
	href: string
	visible: boolean
	labels: Record<LandingLocale, string>
}

export type LandingSectionId =
	| "hero"
	| "features"
	| "pieces"
	| "project-info"
	| "stack"
	| "credits"
	| "play"
	| "faq"

export const DEFAULT_LANDING_SECTION_ORDER: LandingSectionId[] = [
	"hero",
	"features",
	"pieces",
	"project-info",
	"stack",
	"credits",
	"play",
	"faq",
]

export const DEFAULT_HEADER_NAVIGATION: HeaderNavigationItem[] = [
	{
		id: "hero",
		href: "#hero",
		visible: true,
		labels: {
			en: "Hero",
			"zh-TW": "主視覺",
			"zh-CN": "主视觉",
			ja: "ヒーロー",
		},
	},
	{
		id: "features",
		href: "#features",
		visible: true,
		labels: {
			en: "Features",
			"zh-TW": "功能介紹",
			"zh-CN": "功能介绍",
			ja: "機能紹介",
		},
	},
	{
		id: "pieces",
		href: "#pieces",
		visible: true,
		labels: {
			en: "Pieces",
			"zh-TW": "棋子介紹",
			"zh-CN": "棋子介绍",
			ja: "駒の紹介",
		},
	},
	{
		id: "project-info",
		href: "#project-info",
		visible: true,
		labels: {
			en: "Project Info",
			"zh-TW": "專案資訊",
			"zh-CN": "项目信息",
			ja: "プロジェクト情報",
		},
	},
	{
		id: "stack",
		href: "#stack",
		visible: true,
		labels: {
			en: "Tech Stack",
			"zh-TW": "技術棧",
			"zh-CN": "技术栈",
			ja: "技術スタック",
		},
	},
	{
		id: "credits",
		href: "#credits",
		visible: true,
		labels: {
			en: "Credits",
			"zh-TW": "開發者名單",
			"zh-CN": "开发者名单",
			ja: "クレジット",
		},
	},
	{
		id: "play",
		href: "#play",
		visible: true,
		labels: {
			en: "Play",
			"zh-TW": "開始遊戲",
			"zh-CN": "开始游戏",
			ja: "プレイ",
		},
	},
	{
		id: "faq",
		href: "#faq",
		visible: true,
		labels: {
			en: "FAQ",
			"zh-TW": "常見問題",
			"zh-CN": "常见问题",
			ja: "よくある質問",
		},
	},
]

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
	webapp_title: "Jungle Clash",
	header_title: "Jungle Clash",
	shiny_text: "",
	shiny_base_color: "#737373",
	shiny_highlight_color: "#171717",
	shiny_speed_seconds: 2.4,
	shiny_disabled: false,
	header_navigation: DEFAULT_HEADER_NAVIGATION.map((item) => ({
		...item,
		labels: { ...item.labels },
	})),
	landing_section_order: [...DEFAULT_LANDING_SECTION_ORDER],
	landing_copy: {},
}

export type CutInEventType = "capture" | "giant-slayer" | "ambush"

export interface CutInText {
	id: number
	event_type: CutInEventType
	text: string
	updated_at?: string
}

export interface CutInTextInput {
	event_type: CutInEventType
	text: string
}

export type ShapeGridShape = "square" | "hexagon" | "circle" | "triangle"
export type ShapeGridDirection = "diagonal" | "up" | "right" | "down" | "left"

export interface ShapeGridSettings {
	enabled: boolean
	shape: ShapeGridShape
	direction: ShapeGridDirection
	speed: number
	square_size: number
	border_color: string
	opacity: number
}

export const DEFAULT_SHAPE_GRID_SETTINGS: ShapeGridSettings = {
	enabled: true,
	shape: "square",
	direction: "diagonal",
	speed: 0.4,
	square_size: 48,
	border_color: "#6b7280",
	opacity: 0.22,
}

export interface GameEffects {
	background: ShapeGridSettings
	cut_in_duration_seconds: number
	cut_in_texts: CutInText[]
}
