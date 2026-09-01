import { useCallback, useEffect, useState } from "react";
import { showNotification } from "@/components/sync-notification";
import { useI18n } from "@/i18n";
import { api, type AdminMember } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function Members() {
  const { t } = useI18n();
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await api.adminMembers();
      setMembers(result.members);
      return true;
    } catch (reason) {
      setMembers([]);
      showNotification(
        "error",
        reason instanceof Error ? reason.message : t("authError"),
      );
      return false;
    } finally {
      setLoaded(true);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const setPlan = async (id: number, plan: string) => {
    setBusyId(id);
    try {
      await api.adminSetPlan(id, plan);
      if (await load()) {
        showNotification("success", t("feedbackPlanUpdated"));
      }
    } catch (reason) {
      showNotification(
        "error",
        reason instanceof Error ? reason.message : t("authError"),
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold">{t("adminMembers")}</h2>
        <p className="text-muted-foreground">{t("adminMembersSubtitle")}</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t("adminMembers")}</CardTitle>
        </CardHeader>
        <CardContent>
          {loaded && members.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noMembers")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("memberName")}</TableHead>
                  <TableHead>{t("memberEmail")}</TableHead>
                  <TableHead>{t("memberRole")}</TableHead>
                  <TableHead>{t("memberPlan")}</TableHead>
                  <TableHead>{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">
                      {m.display_name}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {m.email ?? "\u2014"}
                    </TableCell>
                    <TableCell>
                      {t(m.role === "admin" ? "roleAdmin" : "roleMember")}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={m.plan_code === "vip" ? "vip" : "secondary"}
                      >
                        {m.plan_code}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {m.plan_code === "vip" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === m.id}
                          onClick={() => setPlan(m.id, "free")}
                        >
                          {t("setPlanFree")}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="vip"
                          disabled={busyId === m.id}
                          onClick={() => setPlan(m.id, "vip")}
                        >
                          {t("setPlanVip")}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
