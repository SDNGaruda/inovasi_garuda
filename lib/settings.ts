"use client";
// Baca/tulis tabel `settings`. Mode demo memakai localStorage sebagai pengganti.
import { createClient, isDemoMode } from "@/lib/supabase/client";

export const DEFAULT_SETTINGS: Record<string, string> = {
  school_name: "UPTD SPF SD Negeri Garuda",
  current_semester: "2026/2027-Ganjil",
  weight_academic: "40",
  weight_attendance: "30",
  weight_extracurricular: "20",
  weight_discipline: "10",
  grade_weight_task: "30",
  grade_weight_midterm: "30",
  grade_weight_final: "40",
  teacher_attendance_url: "https://vercel.app",
};

const LS = "sim_settings";
const readLS = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(LS) ?? "{}"); } catch { return {}; }
};

export async function getSettings(): Promise<Record<string, string>> {
  if (isDemoMode) return { ...DEFAULT_SETTINGS, ...readLS() };
  const { data } = await createClient().from("settings").select("key, value");
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) };
}

export async function saveSettings(values: Record<string, string>): Promise<{ ok: boolean; error?: string }> {
  if (isDemoMode) {
    try { localStorage.setItem(LS, JSON.stringify({ ...readLS(), ...values })); } catch { /* abaikan */ }
    return { ok: true };
  }
  const rows = Object.entries(values).map(([key, value]) => ({ key, value }));
  const { error } = await createClient().from("settings").upsert(rows, { onConflict: "key" });
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** Hanya izinkan https:// (cegah javascript:/data: pada iframe & link). */
export function validateHttpsUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
