"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  nextThemePreference,
  parseThemePreference,
  resolveTheme,
  themePreferenceLabel,
  type ThemePreference,
} from "@/lib/theme";

/**
 * Day/night toggle: cycles Auto (system) → Light → Dark → Auto.
 *
 * The preference is the single source of truth in localStorage; every
 * mounted toggle (public header, admin mobile header, admin sidebar)
 * subscribes to the same store, so they never disagree. In Auto the
 * resolved theme tracks live OS changes via matchMedia. The pre-paint
 * script in the root layout applies the initial theme; this component
 * re-applies on mount (React dev remounts can clear <html> attributes)
 * and on every change.
 */

const THEME_CHANGE_EVENT = "mekfidel-theme-change";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readPreference(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return parseThemePreference(null);
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  // Another tab changed the preference.
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function applyTheme(preference: ThemePreference) {
  const resolved = resolveTheme(
    preference,
    window.matchMedia(DARK_QUERY).matches,
  );
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-theme-preference", preference);
  root.style.colorScheme = resolved;
  // Keep browser chrome in step even when the manual choice overrides
  // the OS scheme the viewport meta tags key off.
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => {
      meta.content = THEME_COLORS[resolved];
    });
}

function setPreference(preference: ThemePreference) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Private mode / storage disabled: theme still applies this session.
  }
  applyTheme(preference);
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

const ICONS = { auto: Monitor, light: Sun, dark: Moon } as const;

export function ThemeToggle({
  variant = "icon",
  className,
}: {
  /** icon: compact header button. sidebar: labelled row for navy chrome. */
  variant?: "icon" | "sidebar";
  className?: string;
}) {
  const preference = useSyncExternalStore(
    subscribe,
    readPreference,
    // Server snapshot: matches SSR markup; the real stored preference
    // is read immediately after hydration.
    () => parseThemePreference(null),
  );

  useEffect(() => {
    applyTheme(preference);
    if (preference !== "auto") return;
    const media = window.matchMedia(DARK_QUERY);
    const onSystemChange = () => applyTheme("auto");
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, [preference]);

  const Icon = ICONS[preference];
  const next = nextThemePreference(preference);
  const label = `Theme: ${themePreferenceLabel(preference)}. Activate to switch to ${themePreferenceLabel(next)}`;

  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={() => setPreference(next)}
        aria-label={label}
        title={label}
        className={cn(
          "flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400",
          className,
        )}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Theme</span>
        <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold text-blue-200">
          {themePreferenceLabel(preference)}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPreference(next)}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 ring-1 ring-transparent transition hover:bg-blue-50 hover:text-blue-700 hover:ring-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white dark:hover:ring-white/15 dark:focus-visible:ring-blue-400",
        className,
      )}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
