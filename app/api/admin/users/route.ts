import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionRole } from "@/lib/supabase/server";

export const runtime = "nodejs";

const ROLES = ["admin", "guru", "bk_inklusi", "pembina_ekskul", "siswa_ortu"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

/** Pemeriksaan bersama: bukan demo, sesi valid, role admin, key tersedia, (non-GET) asal permintaan sama. */
async function guard(req: Request) {
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (demo) return { error: fail("Tidak tersedia di mode demo", 403) };

  if (req.method !== "GET") {
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== new URL(req.url).host) return { error: fail("Asal permintaan tidak diizinkan", 403) };
    if (!(req.headers.get("content-type") ?? "").includes("application/json")) return { error: fail("Content-Type harus application/json", 415) };
  }

  let session: { id: string; role: string } | null = null;
  try { session = await getSessionRole(); } catch { session = null; }
  if (!session) return { error: fail("Silakan login terlebih dahulu", 401) };
  if (session.role !== "admin") return { error: fail("Hanya admin yang boleh mengelola user", 403) };

  const admin = createAdminClient();
  if (!admin) return { error: fail("SUPABASE_SERVICE_ROLE_KEY belum diisi di Vercel (Settings → Environment Variables), lalu Redeploy.", 500) };
  return { admin, session };
}

async function body(req: Request): Promise<Record<string, unknown> | null> {
  try { const b = await req.json(); return b && typeof b === "object" ? (b as Record<string, unknown>) : null; } catch { return null; }
}
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function GET(req: Request) {
  const g = await guard(req); if (g.error) return g.error;
  const users: { id: string; email: string; lastSignIn: string | null }[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await g.admin!.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return fail("Gagal membaca daftar akun: " + error.message, 500);
    data.users.forEach((u) => users.push({ id: u.id, email: u.email ?? "", lastSignIn: u.last_sign_in_at ?? null }));
    if (data.users.length < 200) break;
  }
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const g = await guard(req); if (g.error) return g.error;
  const b = await body(req); if (!b) return fail("Data tidak valid", 400);

  const email = str(b.email).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  const full_name = str(b.full_name);
  const role = str(b.role);
  const nip = str(b.nip) || null;

  if (!EMAIL_RE.test(email)) return fail("Format email tidak valid", 400);
  if (password.length < 8 || password.length > 72) return fail("Kata sandi harus 8–72 karakter", 400);
  if (!full_name || full_name.length > 120) return fail("Nama lengkap wajib diisi (maks. 120 karakter)", 400);
  if (!ROLES.includes(role)) return fail("Role tidak valid", 400);

  const { data, error } = await g.admin!.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } });
  if (error || !data.user) {
    const dup = /already|registered|exists/i.test(error?.message ?? "");
    return fail(dup ? "Email sudah terdaftar" : "Gagal membuat akun: " + (error?.message ?? "tidak diketahui"), dup ? 409 : 500);
  }

  // Profil dibuat otomatis oleh trigger; upsert memastikan nama/role/NIP sesuai input (juga bila trigger belum ada).
  const { error: pe } = await g.admin!.from("profiles").upsert({ id: data.user.id, full_name, role, nip_nisn: nip });
  if (pe) {
    await g.admin!.auth.admin.deleteUser(data.user.id); // batalkan agar tidak ada akun setengah jadi
    const dup = pe.code === "23505";
    return fail(dup ? "NIP/NISN sudah dipakai user lain" : "Gagal menyimpan profil: " + pe.message, dup ? 409 : 500);
  }
  return NextResponse.json({ id: data.user.id, email });
}

export async function PATCH(req: Request) {
  const g = await guard(req); if (g.error) return g.error;
  const b = await body(req); if (!b) return fail("Data tidak valid", 400);
  const id = str(b.id);
  if (!id) return fail("ID user wajib diisi", 400);

  const attrs: { email?: string; password?: string; email_confirm?: boolean } = {};
  if (b.email !== undefined) {
    const email = str(b.email).toLowerCase();
    if (!EMAIL_RE.test(email)) return fail("Format email tidak valid", 400);
    attrs.email = email; attrs.email_confirm = true;
  }
  if (b.password !== undefined && b.password !== "") {
    const pw = typeof b.password === "string" ? b.password : "";
    if (pw.length < 8 || pw.length > 72) return fail("Kata sandi harus 8–72 karakter", 400);
    attrs.password = pw;
  }
  if (!attrs.email && !attrs.password) return fail("Tidak ada yang diubah", 400);

  const { error } = await g.admin!.auth.admin.updateUserById(id, attrs);
  if (error) {
    const dup = /already|registered|exists/i.test(error.message);
    return fail(dup ? "Email sudah dipakai akun lain" : "Gagal memperbarui akun: " + error.message, dup ? 409 : 500);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const g = await guard(req); if (g.error) return g.error;
  const b = await body(req); if (!b) return fail("Data tidak valid", 400);
  const id = str(b.id);
  if (!id) return fail("ID user wajib diisi", 400);
  if (id === g.session!.id) return fail("Anda tidak bisa menghapus akun sendiri", 400);
  const { error } = await g.admin!.auth.admin.deleteUser(id);
  if (error) return fail("Gagal menghapus akun: " + error.message, 500);
  return NextResponse.json({ ok: true });
}
