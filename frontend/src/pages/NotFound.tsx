import { Link } from "react-router-dom";
import { useI18n } from "@/i18n";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
      <div className="text-6xl font-extrabold text-primary">404</div>
      <h1 className="text-2xl font-bold">{t("notFound")}</h1>
      <p className="text-muted-foreground">{t("notFoundDesc")}</p>
      <Link to="/" className={buttonVariants()}>
        {t("goHome")}
      </Link>
    </div>
  );
}
