/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "media",
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef2ff",
          100: "#e0e7ff",
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          900: "#1e1b4b",
        },
        pulse: {
          400: "#38bdf8",
          500: "#0ea5e9",
        },
        status: {
          present: {
            bg: "#ecfdf5",
            text: "#047857",
            dark: {
              bg: "rgba(16, 185, 129, 0.12)",
              text: "#34d399",
            },
          },
          pending: {
            bg: "#fffbeb",
            text: "#b45309",
            dark: {
              bg: "rgba(245, 158, 11, 0.12)",
              text: "#fbbf24",
            },
          },
          absent: {
            bg: "#fef2f2",
            text: "#b91c1c",
            dark: {
              bg: "rgba(239, 68, 68, 0.12)",
              text: "#f87171",
            },
          },
        },
      },
    },
  },
  plugins: [],
};
