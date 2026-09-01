import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
	type ReactNode,
} from "react"
import { api, getToken, setToken, type Membership, type User } from "./api"

interface AuthValue {
	user: User | null
	membership: Membership | null
	loading: boolean
	isAdmin: boolean
	login: (email: string, password: string) => Promise<void>
	adminLogin: (email: string, password: string) => Promise<void>
	register: (email: string, password: string, displayName: string) => Promise<void>
	loginWithGoogle: (idToken: string) => Promise<void>
	logout: () => void
	refresh: () => Promise<void>
	has: (feature: string) => boolean
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
	const [user, setUser] = useState<User | null>(null)
	const [membership, setMembership] = useState<Membership | null>(null)
	const [loading, setLoading] = useState(true)

	const refresh = useCallback(async () => {
		if (!getToken()) {
			setUser(null)
			setMembership(null)
			setLoading(false)
			return
		}
		try {
			const { user: u, membership: m } = await api.me()
			setUser(u)
			setMembership(m)
		} catch {
			setToken(null)
			setUser(null)
			setMembership(null)
		} finally {
			setLoading(false)
		}
	}, [])

	useEffect(() => {
		void refresh()
	}, [refresh])

	const apply = useCallback((token: string, u: User, m: Membership) => {
		setToken(token)
		setUser(u)
		setMembership(m)
		setLoading(false)
	}, [])

	const login = useCallback(
		async (email: string, password: string) => {
			const r = await api.login(email, password)
			apply(r.token, r.user, r.membership)
		},
		[apply],
	)

	const adminLogin = useCallback(
		async (email: string, password: string) => {
			const r = await api.adminLogin(email, password)
			apply(r.token, r.user, r.membership)
		},
		[apply],
	)

	const register = useCallback(
		async (email: string, password: string, displayName: string) => {
			const r = await api.register(email, password, displayName)
			apply(r.token, r.user, r.membership)
		},
		[apply],
	)

	const loginWithGoogle = useCallback(
		async (idToken: string) => {
			const r = await api.google(idToken)
			apply(r.token, r.user, r.membership)
		},
		[apply],
	)

	const logout = useCallback(() => {
		setToken(null)
		setUser(null)
		setMembership(null)
	}, [])

	const has = useCallback(
		(feature: string) => Boolean(membership?.benefits.includes(feature)),
		[membership],
	)

	const value = useMemo<AuthValue>(
		() => ({
			user,
			membership,
			loading,
			isAdmin: user?.role === "admin",
			login,
			adminLogin,
			register,
			loginWithGoogle,
			logout,
			refresh,
			has,
		}),
		[user, membership, loading, login, adminLogin, register, loginWithGoogle, logout, refresh, has],
	)

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
	const ctx = useContext(AuthContext)
	if (!ctx) throw new Error("useAuth must be used within AuthProvider")
	return ctx
}
