import { useEffect } from "react";
import { useAtomValue } from "jotai";
import { themeAtom } from "../store";

export default function ThemeEffect() {
  const theme = useAtomValue(themeAtom);

  useEffect(() => {
    const root = document.documentElement;

    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  return null;
}
