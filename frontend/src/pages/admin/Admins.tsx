import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { showNotification } from "@/components/sync-notification";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/i18n";
import { api, type AdminAccount } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AdminAccountDialog, { type AdminForm } from "./AdminAccountDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const emptyForm: AdminForm = { display_name: "", email: "", password: "" };

export default function Admins() {
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AdminAccount | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await api.adminAccounts();
      setAdmins(result.admins);
    } catch (err) {
      const message = err instanceof Error ? err.message : t("authError");
      showNotification("error", message);
    } finally {
      setLoaded(true);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (admin: AdminAccount) => {
    setEditing(admin);
    setForm({ display_name: admin.display_name, email: admin.email, password: "" });
    setOpen(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const wasEditing = Boolean(editing);
    try {
      if (editing) {
        await api.adminAccountUpdate(editing.id, {
          display_name: form.display_name,
          email: form.email,
          password: form.password || undefined,
        });
      } else {
        await api.adminAccountCreate(form);
      }
      setOpen(false);
      showNotification(
        "success",
        t(wasEditing ? "feedbackUpdated" : "feedbackCreated"),
      );
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : t("authError");
      showNotification("error", message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (admin: AdminAccount) => {
    if (!window.confirm(t("adminDeleteConfirm"))) return;
    try {
      await api.adminAccountDelete(admin.id);
      showNotification("success", t("feedbackDeleted"));
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : t("authError");
      showNotification("error", message);
    }
  };

  const formatDate = (value?: string | null) =>
    value
      ? new Intl.DateTimeFormat(lang, { dateStyle: "medium" }).format(new Date(value))
      : t("never");

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t("adminAdmins")}</h2>
          <p className="text-muted-foreground">{t("adminAdminsSubtitle")}</p>
        </div>
        <Button onClick={openCreate}>
          <Plus data-icon="inline-start" />
          {t("adminNew")}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("adminAccounts")}</CardTitle>
        </CardHeader>
        <CardContent>
          {!loaded ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t("loading")}
            </p>
          ) : admins.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("adminNoAccounts")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("displayName")}</TableHead>
                  <TableHead>{t("email")}</TableHead>
                  <TableHead>{t("createdAt")}</TableHead>
                  <TableHead>{t("lastLogin")}</TableHead>
                  <TableHead>{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {admins.map((admin) => {
                  const isCurrent = admin.id === user?.id;
                  return (
                    <TableRow key={admin.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {admin.display_name}
                          {isCurrent ? <Badge variant="secondary">{t("adminYou")}</Badge> : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{admin.email}</TableCell>
                      <TableCell>{formatDate(admin.created_at)}</TableCell>
                      <TableCell>{formatDate(admin.last_login_at)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" onClick={() => openEdit(admin)}>
                            <Pencil data-icon="inline-start" />
                            {t("edit")}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={isCurrent}
                            onClick={() => void remove(admin)}
                          >
                            <Trash2 data-icon="inline-start" />
                            {t("remove")}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AdminAccountDialog
        open={open}
        editing={editing}
        form={form}
        busy={busy}
        onOpenChange={setOpen}
        onFormChange={setForm}
        onSubmit={submit}
      />
    </div>
  );
}
