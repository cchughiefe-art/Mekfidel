/**
 * Colour theme preference: light, dark, or auto (follow the OS).
 *
 * Pure logic only — DOM/localStorage wiring lives in
 * components/layout/theme-toggle.tsx, and the pre-paint inline script
 * (themeInitScript below) is injected by the root layout so the correct
 * theme is applied before first paint, with no flash.
 */

export type ThemePreference = "light" | "dark" | "auto";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "mekfidel-theme";
export const DEFAULT_THEME_PREFERENCE: ThemePreference = "auto";
export const THEME_PREFERENCES: readonly ThemePreference[] = [
  "auto",
  "light",
  "dark",
];

/** Browser chrome colour per resolved theme (meta theme-color). */
export const THEME_COLORS: Record<ResolvedTheme, string> = {
  light: "#ffffff",
  dark: "#060f24",
};

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "auto";
}

/** Anything unrecognised (missing, corrupt, older format) means auto. */
export function parseThemePreference(value: unknown): ThemePreference {
  return isThemePreference(value) ? value : DEFAULT_THEME_PREFERENCE;
}

/** Auto follows the operating system; light/dark are explicit. */
export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === "auto") return systemPrefersDark ? "dark" : "light";
  return preference;
}

/** Toggle cycle: auto → light → dark → auto. */
export function nextThemePreference(
  preference: ThemePreference,
): ThemePreference {
  const index = THEME_PREFERENCES.indexOf(preference);
  return THEME_PREFERENCES[(index + 1) % THEME_PREFERENCES.length];
}

export function themePreferenceLabel(preference: ThemePreference): string {
  switch (preference) {
    case "light":
      return "Light";
    case "dark":
      return "Dark";
    case "auto":
      return "Auto (system)";
  }
}

/**
 * Inline script for the root layout <head>. Runs synchronously while the
 * HTML is parsed — before first paint — reading the stored preference
 * (default auto = prefers-color-scheme) and stamping the resolved theme
 * on <html>: the `dark` class Tailwind's class strategy keys off, plus
 * data attributes and color-scheme for native controls/scrollbars.
 * Kept dependency-free and defensive: storage or matchMedia failures
 * fall back to light rather than breaking the page.
 */
export const themeInitScript = `(function(){var p="auto";try{p=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})}catch(e){}if(p!=="light"&&p!=="dark")p="auto";var d=p==="dark";if(p==="auto"){try{d=window.matchMedia("(prefers-color-scheme: dark)").matches}catch(e){}}var r=document.documentElement;r.classList.toggle("dark",d);r.setAttribute("data-theme",d?"dark":"light");r.setAttribute("data-theme-preference",p);r.style.colorScheme=d?"dark":"light"})()`;
