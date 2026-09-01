import { ChevronDown, Globe, Moon, Sun } from "lucide-react";
import { useLandingText } from "@/components/SiteSettings";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import type { Lang } from "@/i18n/translations";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function LanguageSelect({ className }: { className?: string }) {
  const { lang, setLang, langs, t } = useI18n();

  return (
    <div className={cn("relative inline-flex items-center", className)}>
      <Globe className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground" />
      <select
        aria-label={t("language")}
        value={lang}
        onChange={(event) => setLang(event.target.value as Lang)}
        className="h-9 appearance-none rounded-md border border-input bg-transparent pl-8 pr-8 text-sm shadow-xs outline-none transition-[color,box-shadow] hover:bg-accent hover:text-accent-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
      >
        {langs.map((language) => (
          <option key={language.code} value={language.code}>
            {language.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-4 text-muted-foreground" />
    </div>
  );
}

export function FooterCustomize() {
  const t = useLandingText();
  const { theme, setTheme } = useTheme();
  const nextTheme = theme === "dark" ? "light" : "dark";
  const nextThemeLabel = t(nextTheme);

  return (
    <div className="flex items-center justify-center gap-2 lg:justify-end">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11"
        aria-label={`${t("theme")}: ${nextThemeLabel}`}
        title={`${t("theme")}: ${nextThemeLabel}`}
        onClick={() => setTheme(nextTheme)}
      >
        {theme === "dark" ? (
          <Sun aria-hidden="true" />
        ) : (
          <Moon aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}
