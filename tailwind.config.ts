import type { Config } from "tailwindcss";

// Palet mengikuti brief: emerald #10B981, sky #0EA5E9, violet #8B5CF6,
// amber #F59E0B, red #EF4444 (semuanya = tailwind *-500 bawaan).
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        // Kuning telur: warna tema aplikasi (tombol, menu aktif, fokus, tautan)
        brand: {
          50: "#FFFAEB", 100: "#FFF1C7", 200: "#FFE48F", 300: "#FFD45C", 400: "#FFC53A",
          500: "#F0AE12", 600: "#C98A06", 700: "#9A6804", 800: "#7A5206",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,23,42,.04), 0 1px 3px rgba(15,23,42,.06)",
      },
    },
  },
  plugins: [],
};
export default config;
