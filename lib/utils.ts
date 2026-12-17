import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const initials = (name: string) =>
  name.replace(/[.,].*$/, "").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

/** Tanggal lokal perangkat, format YYYY-MM-DD. */
export const todayISO = () => new Date().toLocaleDateString("en-CA");

export const pct =(n: number, digits = 1) => `${n.toFixed(digits)}%`;
