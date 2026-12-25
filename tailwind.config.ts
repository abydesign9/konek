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
        indigo: "#22315C",
        "raviion-green": "#2E9E6B",
        gold: "#E2932F",
        // Raviion design system tokens — admin dashboard chrome (dense,
        // desktop-first) sits on these; the customer app keeps using
        // background/indigo/raviion-green/gold directly.
        ivory: "#FAF6F0",
        "text-primary": "#1E2435",
        "text-secondary": "#6C748A",
        "border-soft": "#E4DED5",
        "hover-tint": "#F3EEE7",
        "disabled-bg": "#F1EEE9",
      },
      fontFamily: {
        heading: ["var(--font-inter)", "sans-serif"],
        body: ["var(--font-inter)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
