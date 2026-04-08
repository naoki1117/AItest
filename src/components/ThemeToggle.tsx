import { useAtom } from "jotai";
import { themeAtom } from "../store";

export default function ThemeToggle() {
  const [theme, setTheme] = useAtom(themeAtom);

  return (
    <button
      type="button"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="rounded-2xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
    >
      {theme === "dark" ? "Lightテーマに切替" : "Darkテーマに切替"}
    </button>
  );
}
