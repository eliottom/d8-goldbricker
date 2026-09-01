import { useState, type ComponentType, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Gamepad2, LogOut, Menu as MenuIcon, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
}

/**
 * Sidebar dashboard shell aligned with the shadcn dashboard/landing template:
 * a fixed left sidebar (drawer on mobile) + a sticky contextual header.
 */
export function DashboardLayout({
  title,
  subtitle,
  nav,
  fullViewport = false,
  showPlayLink = true,
  children,
}: {
  title: string;
  subtitle?: string;
  nav: NavItem[];
  fullViewport?: boolean;
  showPlayLink?: boolean;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [openNav, setOpenNav] = useState(false);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      isActive && "bg-sidebar-accent text-sidebar-accent-foreground",
    );

  return (
    <div
      className={cn(
        "flex bg-background/90 text-foreground",
        fullViewport ? "min-h-svh" : "min-h-[calc(100svh-5.5rem)]",
      )}
    >
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-[60] flex w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform md:static md:translate-x-0",
          openNav ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
          <Link to="/" className="flex items-center gap-2 font-bold">
            <span className="text-xl">{"\u{1F42F}"}</span>
            <span>{t("brand")}</span>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setOpenNav(false)}
            aria-label={t("close")}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpenNav(false)}
              className={linkClass}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
          {showPlayLink ? (
            <NavLink
              to="/#play"
              onClick={() => setOpenNav(false)}
              className={cn(
                "mt-2 flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}
            >
              <Gamepad2 className="h-4 w-4" />
              {t("dashPlay")}
            </NavLink>
          ) : null}
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <div className="mb-2 px-1">
            <div className="truncate text-sm font-medium">
              {user?.display_name}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {user?.email}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => {
              logout();
              navigate("/");
            }}
          >
            <LogOut className="h-4 w-4" /> {t("signOut")}
          </Button>
        </div>
      </aside>

      {openNav ? (
        <div
          className="fixed inset-0 z-[55] bg-black/50 md:hidden"
          onClick={() => setOpenNav(false)}
        />
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-md">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setOpenNav(true)}
            aria-label={t("navDashboard")}
          >
            <MenuIcon className="h-5 w-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold">{title}</h1>
            {subtitle ? (
              <p className="truncate text-xs text-muted-foreground">
                {subtitle}
              </p>
            ) : null}
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
