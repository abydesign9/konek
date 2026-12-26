import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      borderRadius: { xl: "12px", "2xl": "16px", "3xl": "20px" },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        indigo: "#191932",
        "raviion-green": "#5144dc",
        gold: "#E2932F",
        // Raviion design system tokens — admin dashboard chrome (dense,
        // desktop-first) sits on these; the customer app keeps using
        // background/indigo/raviion-green/gold directly.
        ivory: "#f6f7fb",
        "text-primary": "#1E2435",
        "text-secondary": "#5e6277",
        "border-soft": "#e6e7ef",
        "hover-tint": "#eeedff",
        "disabled-bg": "#f0f1f7",
      },
      fontFamily: {
        heading: ["var(--font-manrope)", "var(--font-inter)", "sans-serif"],
        body: ["var(--font-inter)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
