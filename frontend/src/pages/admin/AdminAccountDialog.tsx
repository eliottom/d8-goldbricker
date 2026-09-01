import type { Dispatch, FormEvent, SetStateAction } from "react";
import { useI18n } from "@/i18n";
import type { AdminAccount } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export interface AdminForm {
  display_name: string;
  email: string;
  password: string;
}

interface AdminAccountDialogProps {
  open: boolean;
  editing: AdminAccount | null;
  form: AdminForm;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onFormChange: Dispatch<SetStateAction<AdminForm>>;
  onSubmit: (event: FormEvent) => void;
}

export default function AdminAccountDialog({
  open,
  editing,
  form,
  busy,
  onOpenChange,
  onFormChange,
  onSubmit,
}: AdminAccountDialogProps) {
  const { t } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form className="flex flex-col gap-6" onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>{t(editing ? "adminEdit" : "adminNew")}</DialogTitle>
            <DialogDescription>{t("adminFormDesc")}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="admin-display-name">{t("displayName")}</FieldLabel>
              <Input
                id="admin-display-name"
                value={form.display_name}
                onChange={(event) =>
                  onFormChange({ ...form, display_name: event.target.value })
                }
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="admin-email">{t("email")}</FieldLabel>
              <Input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(event) => onFormChange({ ...form, email: event.target.value })}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="admin-password">{t("password")}</FieldLabel>
              <Input
                id="admin-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={form.password}
                onChange={(event) => onFormChange({ ...form, password: event.target.value })}
                required={!editing}
              />
              {editing ? (
                <FieldDescription>{t("adminPasswordOptional")}</FieldDescription>
              ) : null}
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? t("saving") : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
