import { Sun, Moon, Laptop } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

export default function ThemeToggle({ className = "" }) {
  const { theme, effectiveTheme, setTheme } = useTheme();

  function cycleTheme() {
    if (theme === "light") {
      setTheme("dark");
    } else if (theme === "dark") {
      setTheme("system");
    } else {
      setTheme("light");
    }
  }

  const label =
    theme === "system"
      ? `System theme (${effectiveTheme})`
      : theme === "dark"
      ? "Dark theme"
      : "Light theme";

  return (
    <button
      type="button"
      onClick={cycleTheme}
      aria-label={`Switch theme (currently ${label})`}
      title={`Switch theme (currently ${label})`}
      className={`relative inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-slate-200 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600 ${className}`}
    >
      {theme === "system" ? (
        <Laptop className="size-4" aria-hidden="true" />
      ) : effectiveTheme === "dark" ? (
        <Moon className="size-4" aria-hidden="true" />
      ) : (
        <Sun className="size-4" aria-hidden="true" />
      )}
      <span className="sr-only">{label}</span>
    </button>
  );
}

