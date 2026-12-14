import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";

export type AppTheme = "light" | "dark";

const THEME_STORAGE_KEY = "bhromon_khata_theme_v1";

export function getSavedTheme(): AppTheme {
  if (typeof window === "undefined") return "light";
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "dark" || raw === "light") return raw;
  } catch {
    // ignore storage errors
  }
  return "light";
}

export function applyTheme(theme: AppTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "dark" ? "#16241D" : "#2E6B4E");
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }

  if (Capacitor.isNativePlatform()) {
    void StatusBar.setBackgroundColor({
      color: theme === "dark" ? "#16241D" : "#2E6B4E",
    }).catch(() => {});
    void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  }
}

export function toggleSavedTheme(): AppTheme {
  const next: AppTheme = getSavedTheme() === "dark" ? "light" : "dark";
  applyTheme(next);
  return next;
}
