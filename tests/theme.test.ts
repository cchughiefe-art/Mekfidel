import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_COLORS,
  THEME_PREFERENCES,
  THEME_STORAGE_KEY,
  isThemePreference,
  nextThemePreference,
  parseThemePreference,
  resolveTheme,
  themeInitScript,
  themePreferenceLabel,
} from "@/lib/theme";

describe("theme preference parsing", () => {
  it("defaults to auto so first visits follow the OS", () => {
    expect(DEFAULT_THEME_PREFERENCE).toBe("auto");
    expect(parseThemePreference(null)).toBe("auto");
    expect(parseThemePreference(undefined)).toBe("auto");
  });

  it("accepts the three stored preferences", () => {
    for (const preference of THEME_PREFERENCES) {
      expect(parseThemePreference(preference)).toBe(preference);
      expect(isThemePreference(preference)).toBe(true);
    }
  });

  it("treats corrupt or legacy stored values as auto", () => {
    for (const value of ["", "system", "DARK", "night", 1, true, {}]) {
      expect(parseThemePreference(value)).toBe("auto");
      expect(isThemePreference(value)).toBe(false);
    }
  });
});

describe("resolveTheme", () => {
  it("auto follows prefers-color-scheme both ways", () => {
    expect(resolveTheme("auto", true)).toBe("dark");
    expect(resolveTheme("auto", false)).toBe("light");
  });

  it("explicit choices win over the OS", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
  });
});

describe("nextThemePreference", () => {
  it("cycles auto → light → dark → auto", () => {
    expect(nextThemePreference("auto")).toBe("light");
    expect(nextThemePreference("light")).toBe("dark");
    expect(nextThemePreference("dark")).toBe("auto");
  });

  it("returns to the start after a full cycle", () => {
    let preference = DEFAULT_THEME_PREFERENCE;
    for (let i = 0; i < THEME_PREFERENCES.length; i++) {
      preference = nextThemePreference(preference);
    }
    expect(preference).toBe(DEFAULT_THEME_PREFERENCE);
  });
});

describe("labels and colours", () => {
  it("labels every preference for the toggle aria-label", () => {
    expect(themePreferenceLabel("auto")).toBe("Auto (system)");
    expect(themePreferenceLabel("light")).toBe("Light");
    expect(themePreferenceLabel("dark")).toBe("Dark");
  });

  it("browser chrome matches each resolved theme's page colour", () => {
    expect(THEME_COLORS.light).toBe("#ffffff");
    expect(THEME_COLORS.dark).toBe("#060f24");
  });
});

describe("themeInitScript (pre-paint, no flash)", () => {
  it("reads the same storage key the toggle writes", () => {
    expect(themeInitScript).toContain(
      `localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})`,
    );
  });

  it("falls back to the OS scheme and stamps class + color-scheme", () => {
    expect(themeInitScript).toContain("(prefers-color-scheme: dark)");
    expect(themeInitScript).toContain('classList.toggle("dark"');
    expect(themeInitScript).toContain("data-theme-preference");
    expect(themeInitScript).toContain("colorScheme");
  });

  it("is a self-contained IIFE with no external references", () => {
    expect(themeInitScript.startsWith("(function(){")).toBe(true);
    expect(themeInitScript.endsWith("})()")).toBe(true);
    expect(themeInitScript).not.toContain("import");
    expect(themeInitScript).not.toContain("</script");
  });

  it("executes against a stub DOM for stored dark, auto-dark and auto-light", () => {
    const run = (stored: string | null, systemDark: boolean) => {
      const classes = new Set<string>();
      const attrs: Record<string, string> = {};
      const root = {
        classList: {
          toggle: (name: string, force: boolean) =>
            force ? classes.add(name) : classes.delete(name),
        },
        setAttribute: (name: string, value: string) => {
          attrs[name] = value;
        },
        style: {} as Record<string, string>,
      };
      const localStorage = { getItem: () => stored };
      const window = {
        matchMedia: () => ({ matches: systemDark }),
      };
      const document = { documentElement: root };
      new Function("localStorage", "window", "document", themeInitScript)(
        localStorage,
        window,
        document,
      );
      return { dark: classes.has("dark"), attrs, style: root.style };
    };

    expect(run("dark", false)).toMatchObject({
      dark: true,
      attrs: { "data-theme": "dark", "data-theme-preference": "dark" },
      style: { colorScheme: "dark" },
    });
    expect(run(null, true)).toMatchObject({
      dark: true,
      attrs: { "data-theme": "dark", "data-theme-preference": "auto" },
    });
    expect(run("corrupt", false)).toMatchObject({
      dark: false,
      attrs: { "data-theme": "light", "data-theme-preference": "auto" },
      style: { colorScheme: "light" },
    });
    expect(run("light", true).dark).toBe(false);
  });
});
