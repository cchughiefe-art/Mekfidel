import type { Config } from "tailwindcss";

/**
 * Mekfidel design tokens.
 *
 * Brand: blue is the primary colour, red is a sparing accent (sale,
 * cart count, key rules), white/slate neutrals carry the surfaces.
 * The scales below mirror the CSS variables in globals.css so utility
 * classes and hand-written component classes stay in sync.
 */
const config: Config = {
  // Day/night: `dark` class on <html>, set pre-paint by the root layout
  // script (auto = prefers-color-scheme; see src/lib/theme.ts).
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#2563eb",
          50: "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          300: "#93c5fd",
          400: "#60a5fa",
          500: "#3b82f6",
          600: "#2563eb",
          700: "#1d4ed8",
          800: "#1e40af",
          900: "#1e3a8a",
          950: "#172554",
        },
        secondary: {
          DEFAULT: "#dc2626",
          50: "#fef2f2",
          100: "#fee2e2",
          200: "#fecaca",
          300: "#fca5a5",
          400: "#f87171",
          500: "#ef4444",
          600: "#dc2626",
          700: "#b91c1c",
          800: "#991b1b",
          900: "#7f1d1d",
          950: "#450a0a",
        },
        // Deep navy used for hero / footer / admin chrome.
        navy: {
          DEFAULT: "#0b1e42",
          800: "#10295c",
          900: "#0b1e42",
          950: "#060f24",
        },
        ink: {
          DEFAULT: "#0f172a",
          soft: "#334155",
          muted: "#475569",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      fontSize: {
        display: ["3.5rem", { lineHeight: "1.05", letterSpacing: "-0.02em" }],
        "display-sm": [
          "2.5rem",
          { lineHeight: "1.08", letterSpacing: "-0.02em" },
        ],
        title: ["2rem", { lineHeight: "1.15", letterSpacing: "-0.015em" }],
        lead: ["1.125rem", { lineHeight: "1.65" }],
        eyebrow: [
          "0.75rem",
          { lineHeight: "1rem", letterSpacing: "0.14em", fontWeight: "700" },
        ],
      },
      letterSpacing: {
        eyebrow: "0.14em",
      },
      borderRadius: {
        lg: "var(--radius)",
        xl: "calc(var(--radius) + 0.25rem)",
        "2xl": "calc(var(--radius) + 0.5rem)",
        "3xl": "calc(var(--radius) + 1rem)",
      },
      boxShadow: {
        xs: "0 1px 2px rgb(15 23 42 / 0.05)",
        card: "0 1px 2px rgb(15 23 42 / 0.05), 0 8px 24px -12px rgb(15 23 42 / 0.12)",
        "card-hover":
          "0 2px 4px rgb(15 23 42 / 0.06), 0 20px 40px -16px rgb(30 58 138 / 0.25)",
        lift: "0 12px 32px -12px rgb(15 23 42 / 0.25)",
        header:
          "0 1px 0 rgb(15 23 42 / 0.06), 0 12px 32px -20px rgb(15 23 42 / 0.35)",
        cta: "0 10px 24px -10px rgb(37 99 235 / 0.55)",
        "cta-red": "0 10px 24px -10px rgb(220 38 38 / 0.5)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-out forwards",
        "slide-up": "slideUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "slide-down": "slideDown 0.25s ease-out forwards",
        "scale-in": "scaleIn 0.25s ease-out forwards",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideDown: {
          "0%": { opacity: "0", transform: "translateY(-8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.97)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
