import { Navigate, Outlet } from "react-router-dom";
import { LayoutDashboard, PanelsTopLeft, Settings, Users } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/i18n";
import {
  DashboardLayout,
  type NavItem,
} from "@/components/layouts/DashboardLayout";

/** Route element for /admin/* — guards auth + admin role, then renders the sidebar shell. */
export default function AdminShell() {
  const { user, loading, isAdmin } = useAuth();
  const { t } = useI18n();

  if (loading) return null;

  if (!user || !isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  const nav: NavItem[] = [
    {
      to: "/admin",
      label: t("adminOverview"),
      icon: LayoutDashboard,
      end: true,
    },
    {
      to: "/admin/page-builder",
      label: t("adminLandingLayout"),
      icon: PanelsTopLeft,
    },
    { to: "/admin/users", label: t("adminMembers"), icon: Users },
    { to: "/admin/setting", label: t("adminSettings"), icon: Settings },
  ];

  return (
    <DashboardLayout
      title={t("navAdmin")}
      nav={nav}
      fullViewport
      showPlayLink={false}
    >
      <Outlet />
    </DashboardLayout>
  );
}
