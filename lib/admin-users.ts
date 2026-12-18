import { isDemoMode } from "@/lib/supabase/client";

type Result = { ok: boolean; error?: string };
export type AuthAccount = { id: string; email: string; lastSignIn: string | null };

async function call(method: string, payload?: unknown): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> {
  try {
    const res = await fetch("/api/admin/users", {
      method,
      headers: payload ? { "Content-Type": "application/json" } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: (data as { error?: string }).error ?? "Permintaan gagal." };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Tidak bisa menghubungi server. Periksa koneksi internet." };
  }
}

export async function listAuthUsers(): Promise<AuthAccount[]> {
  if (isDemoMode) return [];
  const r = await call("GET");
  if (!r.ok) throw new Error(r.error);
  return (r.data?.users as AuthAccount[]) ?? [];
}

export async function createUser(v: { email: string; password: string; full_name: string; role: string; nip?: string }): Promise<Result & { id?: string }> {
  if (isDemoMode) return { ok: true, id: "demo-" + Date.now() };
  const r = await call("POST", v);
  return r.ok ? { ok: true, id: r.data?.id as string } : { ok: false, error: r.error };
}

export async function updateAccount(id: string, v: { email?: string; password?: string }): Promise<Result> {
  if (isDemoMode) return { ok: true };
  const r = await call("PATCH", { id, ...v });
  return { ok: r.ok, error: r.error };
}

export async function deleteUser(id: string): Promise<Result> {
  if (isDemoMode) return { ok: true };
  const r = await call("DELETE", { id });
  return { ok: r.ok, error: r.error };
}

/** Kata sandi acak 12 karakter (tanpa karakter yang mudah tertukar). */
export function randomPassword(len = 12): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(len));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}
