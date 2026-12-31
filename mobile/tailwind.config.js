/** @type {import('tailwindcss').Config} */
// ClassPulse "Ivy Emerald & Warm Stone" design system.
// NativeWind (Tailwind v3) has no CSS-variable theming, so light values live at
// the top level and dark values in the `dark.*` namespace (used with `dark:`
// variants; darkMode follows the system via "media"). Screens consume the
// SEMANTIC tokens only (`bg-canvas dark:bg-dark-canvas`, `text-ink-primary
// dark:text-dark-ink-primary`, `border-hairline dark:border-dark-border`, …) —
// TD-05 closed 2026-12-31. The `slate`/`gray` remap to the Warm Stone scale
// stays as a safety net for stray literals, not a license to use them.
const stone = {
  50: "#FAFAF9",
  100: "#F5F5F4",
  200: "#E7E5E4",
  300: "#D6D3D1",
  400: "#A8A29E",
  500: "#78716C",
  600: "#57534E",
  700: "#44403C",
  800: "#292524",
  900: "#1C1917",
  950: "#0C0A09",
};

module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "media",
  theme: {
    extend: {
      colors: {
        slate: stone,
        gray: stone,
        canvas: "#FAF9F6",
        surface: "#FFFFFF",
        elevated: "#FFFFFF",
        subtle: "#F3F2EE",
        hairline: "#E7E5E4",
        ink: {
          primary: "#1C1917",
          secondary: "#57534E",
          muted: "#6F6A64",
        },
        dark: {
          canvas: "#0C0A09",
          surface: "#1C1917",
          elevated: "#292524",
          subtle: "#231F1D",
          border: "#292524",
          ink: {
            primary: "#FAFAF9",
            secondary: "#A8A29E",
            muted: "#96908A",
          },
        },
        brand: {
          50: "#ECFDF5",
          100: "#D1FAE5",
          400: "#34D399",
          500: "#10B981",
          600: "#059669",
          700: "#047857",
          900: "#064E3B",
          soft: "rgba(5, 150, 105, 0.09)",
          softDark: "rgba(16, 185, 129, 0.15)",
        },
        pulse: {
          400: "#FBBF24",
          500: "#D97706",
          soft: "rgba(217, 119, 6, 0.13)",
          softDark: "rgba(251, 191, 36, 0.15)",
        },
        status: {
          present: {
            bg: "#ECFDF5",
            text: "#047857",
            dark: {
              bg: "rgba(16, 185, 129, 0.15)",
              text: "#34D399",
            },
          },
          pending: {
            bg: "#FFFBEB",
            text: "#B45309",
            dark: {
              bg: "rgba(245, 158, 11, 0.15)",
              text: "#FBBF24",
            },
          },
          absent: {
            bg: "#FEF2F2",
            text: "#B91C1C",
            dark: {
              bg: "rgba(239, 68, 68, 0.15)",
              text: "#F87171",
            },
          },
        },
      },
    },
  },
  plugins: [],
};
