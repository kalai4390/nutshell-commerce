/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cashew: {
          50: "#fdf8f3",
          100: "#f7ead8",
          200: "#eed3ad",
          300: "#e3b67e",
          400: "#d49454",
          500: "#c4773a",
          600: "#a85e2e",
          700: "#874829",
          800: "#6d3b27",
          900: "#5a3122",
        },
      },
    },
  },
  plugins: [],
};
