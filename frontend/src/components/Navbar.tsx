import { Link, useLocation, useNavigate } from "react-router-dom"
import {
	LogOut,
	Menu,
	PawPrint,
	ShieldCheck,
} from "lucide-react"

import { Button, buttonVariants } from "@/components/ui/button"
import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
} from "@/components/ui/navigation-menu"
import { Separator } from "@/components/ui/separator"
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@/components/ui/sheet"
import { useI18n } from "@/i18n"
import { useAuth } from "@/lib/auth"
import { useLandingText, useSiteSettings } from "@/components/SiteSettings"
import { cn } from "@/lib/utils"

export default function Navbar() {
	const { user, isAdmin, logout } = useAuth()
	const t = useLandingText()
	const { lang, t: translate } = useI18n()
	const { settings } = useSiteSettings()
	const navigate = useNavigate()
	const { pathname } = useLocation()
	const navigationItems = settings.header_navigation.filter((item) => item.visible)
	const navigationHref = (href: string) =>
		href.startsWith("#") && pathname !== "/" ? `/${href}` : href

	const signOut = () => {
		logout()
		navigate("/")
	}

	return (
		<header className="fixed top-0 z-50 h-16 w-full bg-background/50 backdrop-blur transition-all duration-300 supports-[backdrop-filter]:bg-background/50">
			<div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
				<Link
					to="/"
					className="flex shrink-0 items-center gap-3 text-lg font-bold tracking-tight"
				>
					<span
						className="flex size-9 items-center justify-center rounded-full bg-foreground text-background"
						aria-hidden="true"
					>
						<PawPrint className="size-4.5" />
					</span>
					{settings.header_title}
				</Link>

				<NavigationMenu className="mx-auto max-lg:hidden" viewport={false}>
					<NavigationMenuList>
						{navigationItems.map((item) => (
							<NavigationMenuItem key={item.id}>
								<NavigationMenuLink
									href={navigationHref(item.href)}
									className="px-4 py-2 text-sm font-medium"
								>
									{item.labels[lang]}
								</NavigationMenuLink>
							</NavigationMenuItem>
						))}
					</NavigationMenuList>
				</NavigationMenu>

				<div className="ml-auto flex items-center gap-2 lg:ml-0">
					{user ? null : (
						<Link
							to="/login"
							className={cn(
								buttonVariants(),
								"h-9 rounded-full px-5 max-lg:hidden",
							)}
						>
							{t("signIn")}
						</Link>
					)}

					<Sheet>
						<SheetTrigger asChild>
							<Button
								variant="outline"
								size="icon"
								className="min-h-11 min-w-11 rounded-full lg:hidden"
								aria-label={translate("landingLayoutHeader")}
							>
								<Menu />
							</Button>
						</SheetTrigger>
						<SheetContent className="w-full max-w-xs">
							<SheetHeader>
								<SheetTitle>{settings.header_title}</SheetTitle>
								<SheetDescription>{t("heroSubtitle")}</SheetDescription>
							</SheetHeader>
							<nav
								className="flex flex-col gap-1 px-4"
								aria-label={translate("landingLayoutHeader")}
							>
								{navigationItems.map((item) => (
									<SheetClose key={item.id} asChild>
										<a
											href={navigationHref(item.href)}
											className={buttonVariants({ variant: "ghost" })}
										>
											{item.labels[lang]}
										</a>
									</SheetClose>
								))}
								{isAdmin ? (
									<SheetClose asChild>
										<Link
											to="/admin"
											className={buttonVariants({ variant: "ghost" })}
										>
											<ShieldCheck data-icon="inline-start" />
											{t("navAdmin")}
										</Link>
									</SheetClose>
								) : null}
							</nav>
							<Separator />
							<div className="flex flex-col gap-3 px-4">
								{user ? (
									<SheetClose asChild>
										<Button variant="outline" onClick={signOut}>
											<LogOut data-icon="inline-start" />
											{t("signOut")}
										</Button>
									</SheetClose>
								) : (
									<SheetClose asChild>
										<Link to="/login" className={buttonVariants()}>
											{t("signIn")}
										</Link>
									</SheetClose>
								)}
							</div>
						</SheetContent>
					</Sheet>
				</div>
			</div>
		</header>
	)
}
