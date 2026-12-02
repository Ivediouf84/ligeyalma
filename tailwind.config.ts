import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#edfcf2",
          100: "#d3f8df",
          200: "#aaf0c4",
          300: "#73e2a3",
          400: "#3bcc7d",
          500: "#16a34a",
          600: "#128a3d",
          700: "#0e6f32",
          800: "#0b5828",
          900: "#074520",
          950: "#042311",
        },
        sidebar: {
          DEFAULT: "#062514",
          dark: "#041a0e",
          hover: "#0c3a20",
          border: "#114728",
        },
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 2px 12px rgba(6, 37, 20, 0.06)",
        popup: "0 12px 32px rgba(6, 37, 20, 0.16)",
        glow: "0 4px 16px rgba(22, 163, 74, 0.35)",
      },
    },
  },
  plugins: [],
};

export default config;
