import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Crown, Gamepad2, Target, Timer } from "lucide-react";
import { useI18n } from "@/i18n";
import { api, type DashboardData } from "@/lib/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import CountUp from "@/components/reactbits/CountUp";

export default function Overview() {
  const { t } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    api
      .dashboard()
      .then(setData)
      .catch(() => setData(null));
  }, []);

  if (!data)
    return (
      <div className="py-20 text-center text-muted-foreground">
        {t("loading")}
      </div>
    );

  const isVip = data.membership.plan_code === "vip";
  const stats = [
    { icon: Gamepad2, label: t("statGames"), value: data.stats.games_played },
    { icon: Crown, label: t("statWins"), value: data.stats.wins },
    {
      icon: Target,
      label: t("statWinRate"),
      value: Math.round(data.stats.win_rate * 100),
      suffix: "%",
    },
    { icon: Timer, label: t("statMoves"), value: data.stats.avg_moves },
  ];

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold">
          {t("welcomeUser").replace("{name}", data.user.display_name)}
        </h2>
        <p className="text-muted-foreground">{t("overviewSubtitle")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="flex flex-col gap-2 p-6">
              <s.icon className="h-5 w-5 text-primary" />
              <div className="text-3xl font-bold">
                <CountUp end={s.value} suffix={s.suffix ?? ""} />
              </div>
              <div className="text-sm text-muted-foreground">{s.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              {t("membershipTitle")}
              <Badge variant={isVip ? "vip" : "secondary"}>
                {data.membership.plan_name}
              </Badge>
            </CardTitle>
            <CardDescription>{t("membershipSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("expiresLabel")}</span>
              <span className="font-medium">
                {data.days_until_expiry != null
                  ? t("planPerDays").replace(
                      "{n}",
                      String(data.days_until_expiry),
                    )
                  : t("never")}
              </span>
            </div>
            <Link
              to="/dashboard/membership"
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "w-full",
              })}
            >
              {t("dashMembership")}
            </Link>
          </CardContent>
        </Card>

        <Card className="flex flex-col justify-between">
          <CardHeader>
            <CardTitle>{t("dashPlay")}</CardTitle>
            <CardDescription>{t("heroSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              to="/#play"
              className={buttonVariants({ className: "w-full" })}
            >
              <Gamepad2 className="h-4 w-4" /> {t("playNow")}
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
