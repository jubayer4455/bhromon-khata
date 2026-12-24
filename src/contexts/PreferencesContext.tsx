import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { formatTaka } from "@/lib/format";

export type AppLanguage = "bn" | "en";

interface StoredPrefs {
  hideBalances: boolean;
  language: AppLanguage;
  lastBackupAt: string | null;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;
}

const PREFS_KEY = "zubro_cost_prefs_v1";

const DEFAULT_PREFS: StoredPrefs = {
  hideBalances: false,
  language: "bn",
  lastBackupAt: null,
  dailyReminderEnabled: false,
  dailyReminderTime: "21:00",
};

function loadPrefs(): StoredPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    return {
      hideBalances: Boolean(parsed.hideBalances),
      language: parsed.language === "en" ? "en" : "bn",
      lastBackupAt: typeof parsed.lastBackupAt === "string" ? parsed.lastBackupAt : null,
      dailyReminderEnabled: Boolean(parsed.dailyReminderEnabled),
      dailyReminderTime:
        typeof parsed.dailyReminderTime === "string" && /^\d{2}:\d{2}$/.test(parsed.dailyReminderTime)
          ? parsed.dailyReminderTime
          : "21:00",
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: StoredPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

interface PreferencesContextValue {
  hideBalances: boolean;
  toggleHideBalances: () => void;
  showTaka: (amount: number, opts?: { showPlus?: boolean }) => string;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (bn: string, en: string) => string;
  lastBackupAt: string | null;
  markBackedUpNow: () => void;
  isBackupOverdue: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;
  setDailyReminder: (enabled: boolean, time?: string) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<StoredPrefs>(() => loadPrefs());

  const update = useCallback((patch: Partial<StoredPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefs(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = prefs.language;
    }
  }, [prefs.language]);

  // Lightweight daily reminder trigger while app is open / PWA active
  useEffect(() => {
    if (!prefs.dailyReminderEnabled) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    const timer = window.setInterval(() => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      if (hhmm !== prefs.dailyReminderTime) return;
      const lastKey = `zubro_reminded_${now.toISOString().slice(0, 10)}`;
      if (localStorage.getItem(lastKey)) return;
      localStorage.setItem(lastKey, "1");
      try {
        new Notification("Zubro Cost — দৈনিক হিসাব", {
          body:
            prefs.language === "en"
              ? "Have you recorded today's expenses yet?"
              : "আজকের খরচ ও লেনদেন লিখে রেখেছেন কি?",
        });
      } catch {
        // ignore notification errors inside WebViews
      }
    }, 30_000);

    return () => window.clearInterval(timer);
  }, [prefs.dailyReminderEnabled, prefs.dailyReminderTime, prefs.language]);

  const toggleHideBalances = useCallback(() => {
    setPrefs((prev) => {
      const next = { ...prev, hideBalances: !prev.hideBalances };
      savePrefs(next);
      return next;
    });
  }, []);

  const showTaka = useCallback(
    (amount: number, opts?: { showPlus?: boolean }) => {
      if (prefs.hideBalances) return "৳•••••";
      return formatTaka(amount, opts);
    },
    [prefs.hideBalances]
  );

  const setLanguage = useCallback((language: AppLanguage) => update({ language }), [update]);

  const t = useCallback(
    (bn: string, en: string) => (prefs.language === "en" ? en : bn),
    [prefs.language]
  );

  const markBackedUpNow = useCallback(() => {
    update({ lastBackupAt: new Date().toISOString() });
  }, [update]);

  const isBackupOverdue = (() => {
    if (!prefs.lastBackupAt) return true;
    const elapsedMs = Date.now() - Date.parse(prefs.lastBackupAt);
    return elapsedMs > 7 * 24 * 60 * 60 * 1000;
  })();

  const setDailyReminder = useCallback(
    (enabled: boolean, time?: string) => {
      update({
        dailyReminderEnabled: enabled,
        ...(time ? { dailyReminderTime: time } : {}),
      });
    },
    [update]
  );

  return (
    <PreferencesContext.Provider
      value={{
        hideBalances: prefs.hideBalances,
        toggleHideBalances,
        showTaka,
        language: prefs.language,
        setLanguage,
        t,
        lastBackupAt: prefs.lastBackupAt,
        markBackedUpNow,
        isBackupOverdue,
        dailyReminderEnabled: prefs.dailyReminderEnabled,
        dailyReminderTime: prefs.dailyReminderTime,
        setDailyReminder,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    return {
      hideBalances: false,
      toggleHideBalances: () => {},
      showTaka: (amt, opts) => formatTaka(amt, opts),
      language: "bn",
      setLanguage: () => {},
      t: (bn) => bn,
      lastBackupAt: null,
      markBackedUpNow: () => {},
      isBackupOverdue: false,
      dailyReminderEnabled: false,
      dailyReminderTime: "21:00",
      setDailyReminder: () => {},
    };
  }
  return ctx;
}
