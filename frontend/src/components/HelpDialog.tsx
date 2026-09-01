import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n } from "@/i18n";
import { api, type HelpItem } from "@/lib/api";

export function HelpButton({
  className,
  children,
  variant = "outline",
}: {
  className?: string;
  children?: ReactNode;
  variant?: "default" | "outline";
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<HelpItem[] | null>(null);

  useEffect(() => {
    if (!open || items) return;
    api
      .help()
      .then((response) => setItems(response.items))
      .catch(() => setItems([]));
  }, [open, items]);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="sm"
        aria-label={t("navHelp")}
        title={t("navHelp")}
        onClick={() => setOpen(true)}
        className={className}
      >
        {children ?? t("navHelp")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("helpDialogTitle")}</DialogTitle>
            <DialogDescription>{t("helpDialogSubtitle")}</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-5">
            {items === null ? (
              <p className="text-sm text-muted-foreground">{t("loading")}</p>
            ) : items.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("helpEmpty")}</p>
            ) : (
              items.map((item) => (
                <div key={item.id} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                      {item.category}
                    </span>
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                  </div>
                  <p className="whitespace-pre-line text-sm text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              ))
            )}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
