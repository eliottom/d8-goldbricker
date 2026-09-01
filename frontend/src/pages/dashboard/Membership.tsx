import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useI18n } from "@/i18n";
import { useAuth } from "@/lib/auth";
import { api, type DashboardData } from "@/lib/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPrice } from "@/lib/utils";

const STATUS_KEY: Record<string, string> = {
  active: "statusActive",
  expired: "statusExpired",
  inactive: "statusInactive",
};

export default function Membership() {
  const { t } = useI18n();
  const { refresh } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    api
      .dashboard()
      .then(setData)
      .catch(() => setData(null));
  };
  useEffect(load, []);

  if (!data)
    return (
      <div className="py-20 text-center text-muted-foreground">
        {t("loading")}
      </div>
    );

  const m = data.membership;
  const isVip = m.plan_code === "vip";

  const change = async (plan: string) => {
    setBusy(true);
    try {
      await api.subscribe(plan);
      await refresh();
      load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold">{t("membershipTitle")}</h2>
        <p className="text-muted-foreground">{t("membershipSubtitle")}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              {t("currentPlan")}
              <Badge variant={isVip ? "vip" : "secondary"}>{m.plan_name}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("statusLabel")}</span>
              <span className="font-medium">
                {t(STATUS_KEY[m.status] ?? "none")}
              </span>
            </div>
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
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("autoRenew")}</span>
              <span className="font-medium">
                {m.auto_renew ? t("statusActive") : t("none")}
              </span>
            </div>
            {m.benefits.length > 0 ? (
              <div className="flex flex-col gap-1 pt-2">
                <span className="text-muted-foreground">{t("benefits")}</span>
                <ul className="flex flex-col gap-1">
                  {m.benefits.map((b) => (
                    <li key={b} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary" /> {b}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="pt-2">
              {isVip ? (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => change("free")}
                >
                  {busy ? t("updating") : t("downgradeFree")}
                </Button>
              ) : (
                <Button
                  variant="vip"
                  disabled={busy}
                  onClick={() => change("vip")}
                >
                  {busy ? t("updating") : t("upgradeVip")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("paymentHistory")}</CardTitle>
          </CardHeader>
          <CardContent>
            {data.payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noPayments")}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("colMethod")}</TableHead>
                    <TableHead>{t("colAmount")}</TableHead>
                    <TableHead>{t("statusLabel")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="text-muted-foreground">
                        {p.provider}
                      </TableCell>
                      <TableCell>
                        {formatPrice(p.amount_cents, p.currency)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            p.status === "paid" ? "success" : "secondary"
                          }
                        >
                          {p.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
