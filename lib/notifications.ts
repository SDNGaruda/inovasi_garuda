"use client";
// Notifikasi dihitung langsung dari data (tanpa tabel tambahan): begitu masalahnya selesai
// (mis. absensi sudah diisi), notifikasinya hilang sendiri. Setiap aturan hanya memakai
// data yang memang boleh dibaca role tersebut (RLS tetap berlaku).
import { createClient, isDemoMode } from "@/lib/supabase/client";
import type { Role } from "@/lib/roles";
import { todayISO } from "@/lib/utils";

export type NotifKind =
  | "absensi" | "alpa" | "pelanggaran" | "program" | "inklusi" | "akun" | "kelas" | "ekskul" | "anak";
export type Notif = {
  /** Stabil selama kondisinya sama; berubah bila kondisinya berubah (agar muncul lagi sebagai baru). */
  id: string;
  kind: NotifKind;
  tone: "red" | "amber" | "sky";
  title: string;
  body: string;
  href: string;
};
type Who = { id: string; role: Role };

/* ------------------------------ util tanggal ------------------------------ */
const toUTC = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const diffDays = (a: string, b: string) => Math.round((toUTC(a) - toUTC(b)) / 86400000); // a - b
const addDays = (iso: string, n: number) => new Date(toUTC(iso) + n * 86400000).toISOString().slice(0, 10);
const when = (n: number) => (n === 0 ? "hari ini" : n === 1 ? "besok" : `${n} hari lagi`);
const list = (xs: string[], max = 4) => (xs.length > max ? `${xs.slice(0, max).join(", ")}, +${xs.length - max} lainnya` : xs.join(", "));

/* ------------------------------ akses data ------------------------------ */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
async function rows(q: PromiseLike<{ data: Row[] | null; error: { message: string } | null }>): Promise<Row[]> {
  const r = await q;
  if (r.error) throw new Error(r.error.message);
  return r.data ?? [];
}
const sb = () => createClient();

/** Kelas yang menjadi tanggung jawab user: admin = semua; guru = wali kelas + penugasan mapel. */
async function scopedClasses(user: Who): Promise<{ id: string; name: string }[]> {
  const c = sb();
  const classes = await rows(c.from("classes").select("id, name, homeroom_teacher_id"));
  if (user.role === "admin") return classes;
  const ta = await rows(c.from("teaching_assignments").select("class_id").eq("teacher_id", user.id));
  const ids = new Set(ta.map((t) => t.class_id));
  return classes.filter((k) => k.homeroom_teacher_id === user.id || ids.has(k.id));
}

/* ------------------------------ aturan ------------------------------ */
type Rule = (user: Who, today: string) => Promise<Notif[]>;

/** Absensi hari ini belum diisi (hari kerja, mulai pukul 07.00). */
const absensiBelumDiisi: Rule = async (user, today) => {
  const now = new Date();
  if (now.getDay() === 0 || now.getDay() === 6 || now.getHours() < 7) return [];
  const classes = await scopedClasses(user);
  if (!classes.length) return [];
  const c = sb();
  const [students, att] = await Promise.all([
    rows(c.from("students").select("id, class_id").in("class_id", classes.map((k) => k.id)).limit(5000)),
    rows(c.from("attendances").select("student_id").eq("date", today).limit(5000)),
  ]);
  const filled = new Set(att.map((a) => a.student_id));
  const withStudents = new Set(students.map((s) => s.class_id));
  const filledClass = new Set(students.filter((s) => filled.has(s.id)).map((s) => s.class_id));
  const missing = classes.filter((k) => withStudents.has(k.id) && !filledClass.has(k.id)).map((k) => k.name)
    .sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
  if (!missing.length) return [];
  return [{
    id: `absensi:${today}`, kind: "absensi", tone: "amber", href: "/absensi",
    title: `Absensi hari ini belum diisi (${missing.length} kelas)`,
    body: list(missing),
  }];
};

/** Siswa dengan Alpa ≥ 3 kali dalam 30 hari terakhir (dalam lingkup kelas user). */
const alpaBerulang: Rule = async (user, today) => {
  const c = sb();
  const [classes, alpa] = await Promise.all([
    scopedClasses(user),
    rows(c.from("attendances").select("student_id").eq("status", "Alpa").gte("date", addDays(today, -30)).limit(5000)),
  ]);
  if (!alpa.length || !classes.length) return [];
  const students = await rows(c.from("students").select("id").in("class_id", classes.map((k) => k.id)).limit(5000));
  const mine = new Set(students.map((s) => s.id));
  const count = new Map<string, number>();
  alpa.forEach((a) => mine.has(a.student_id) && count.set(a.student_id, (count.get(a.student_id) ?? 0) + 1));
  const n = [...count.values()].filter((v) => v >= 3).length;
  if (!n) return [];
  return [{
    id: `alpa:${today.slice(0, 7)}:${n}`, kind: "alpa", tone: "red", href: "/absensi",
    title: `${n} siswa Alpa 3 kali atau lebih`,
    body: "Dalam 30 hari terakhir. Perlu tindak lanjut wali kelas.",
  }];
};

/** Pelanggaran baru dalam 7 hari terakhir (hanya admin & BK; tanpa nama siswa di notifikasi). */
const pelanggaranBaru: Rule = async (_u, today) => {
  const v = await rows(sb().from("violations").select("date, violation_type, points").gte("date", addDays(today, -7)).order("date", { ascending: false }).limit(500));
  if (!v.length) return [];
  const heavy = v.filter((x) => Number(x.points) >= 20).length;
  return [{
    id: `pelanggaran:${v[0].date}:${v.length}`, kind: "pelanggaran", tone: heavy ? "red" : "amber", href: "/pelanggaran",
    title: `${v.length} pelanggaran dicatat dalam 7 hari terakhir`,
    body: `Terbaru: ${v[0].violation_type}${heavy ? ` · ${heavy} berat (≥20 poin)` : ""}`,
  }];
};

/** Program sekolah yang segera dimulai / berakhir (semua role). Admin juga diingatkan jika melewati tanggal selesai. */
const programSegera: Rule = async (user, today) => {
  const p = await rows(sb().from("school_programs").select("id, title, start_date, end_date, status").neq("status", "Selesai").limit(200));
  const out: Notif[] = [];
  const starting = p.filter((x) => x.status === "Direncanakan" && diffDays(x.start_date, today) >= 0 && diffDays(x.start_date, today) <= 7)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
  const ending = p.filter((x) => x.status === "Berjalan" && diffDays(x.end_date, today) >= 0 && diffDays(x.end_date, today) <= 3)
    .sort((a, b) => a.end_date.localeCompare(b.end_date));
  const overdue = user.role === "admin" ? p.filter((x) => x.status === "Berjalan" && diffDays(x.end_date, today) < 0) : [];
  if (starting.length) out.push({
    id: `prog-mulai:${starting.map((x) => x.id).join(",")}`, kind: "program", tone: "sky", href: "/program",
    title: starting.length === 1 ? "Program akan dimulai" : `${starting.length} program akan dimulai`,
    body: starting.map((x) => `${x.title} (${when(diffDays(x.start_date, today))})`).slice(0, 2).join(" · "),
  });
  if (ending.length) out.push({
    id: `prog-akhir:${ending.map((x) => x.id).join(",")}`, kind: "program", tone: "amber", href: "/program",
    title: ending.length === 1 ? "Program segera berakhir" : `${ending.length} program segera berakhir`,
    body: ending.map((x) => `${x.title} (${when(diffDays(x.end_date, today))})`).slice(0, 2).join(" · "),
  });
  if (overdue.length) out.push({
    id: `prog-lewat:${overdue.map((x) => x.id).join(",")}`, kind: "program", tone: "amber", href: "/program",
    title: `${overdue.length} program melewati tanggal selesai`,
    body: `${list(overdue.map((x) => x.title), 2)} — perbarui statusnya.`,
  });
  return out;
};

/** Siswa inklusi tanpa catatan PPI / asesmen (admin & BK). */
const inklusiTanpaCatatan: Rule = async () => {
  const c = sb();
  const [s, r] = await Promise.all([
    rows(c.from("students").select("id").eq("is_inclusion", true).limit(2000)),
    rows(c.from("inclusion_records").select("student_id").limit(2000)),
  ]);
  const has = new Set(r.map((x) => x.student_id));
  const n = s.filter((x) => !has.has(x.id)).length;
  if (!n) return [];
  return [{ id: `inklusi:${n}`, kind: "inklusi", tone: "sky", href: "/inklusi", title: `${n} siswa inklusi belum punya catatan PPI`, body: "Lengkapi ringkasan diagnosis dan akomodasi belajar." }];
};

/** Data awal yang belum lengkap (admin): akun orang tua belum terhubung, siswa tanpa kelas. */
const dataBelumLengkap: Rule = async () => {
  const c = sb();
  const [ortu, linked, noClass] = await Promise.all([
    rows(c.from("profiles").select("id").eq("role", "siswa_ortu").limit(5000)),
    rows(c.from("students").select("profile_id").not("profile_id", "is", null).limit(5000)),
    c.from("students").select("id", { count: "exact", head: true }).is("class_id", null),
  ]);
  const out: Notif[] = [];
  const link = new Set(linked.map((x) => x.profile_id));
  const n = ortu.filter((x) => !link.has(x.id)).length;
  if (n) out.push({ id: `akun:${n}`, kind: "akun", tone: "sky", href: "/pengaturan", title: `${n} akun orang tua belum terhubung ke siswa`, body: "Hubungkan di Pengaturan → Manajemen User agar mereka bisa melihat data anaknya." });
  const k = noClass.count ?? 0;
  if (k) out.push({ id: `kelas:${k}`, kind: "kelas", tone: "amber", href: "/pengaturan", title: `${k} siswa belum punya kelas`, body: "Periksa impor data siswa atau data kelas." });
  return out;
};

/** Ekskul: tanpa anggota / keaktifan rendah (pembina: milik sendiri; admin: semua + tanpa pembina). */
const ekskulPerhatian: Rule = async (user) => {
  const c = sb();
  const [ek, mem] = await Promise.all([
    rows(c.from("extracurriculars").select("id, name, mentor_id").limit(500)),
    rows(c.from("extracurricular_members").select("ekskul_id, attendance_rate").limit(5000)),
  ]);
  const mine = user.role === "admin" ? ek : ek.filter((e) => e.mentor_id === user.id);
  const out: Notif[] = [];
  const empty = mine.filter((e) => !mem.some((m) => m.ekskul_id === e.id)).map((e) => e.name);
  if (empty.length) out.push({ id: `ek-kosong:${empty.length}`, kind: "ekskul", tone: "amber", href: "/ekskul", title: `${empty.length} ekskul belum punya anggota`, body: list(empty) });
  if (user.role === "pembina_ekskul") {
    const low = mine.map((e) => ({ name: e.name, n: mem.filter((m) => m.ekskul_id === e.id && Number(m.attendance_rate) < 60).length })).filter((x) => x.n > 0);
    const total = low.reduce((a, x) => a + x.n, 0);
    if (total) out.push({ id: `ek-rendah:${total}`, kind: "ekskul", tone: "amber", href: "/ekskul", title: `${total} anggota ekskul keaktifannya di bawah 60%`, body: low.map((x) => `${x.name} (${x.n})`).join(", ") });
  }
  if (user.role === "admin") {
    const n = ek.filter((e) => !e.mentor_id).length;
    if (n) out.push({ id: `ek-pembina:${n}`, kind: "ekskul", tone: "sky", href: "/ekskul", title: `${n} ekskul belum punya pembina`, body: "Tetapkan pembina agar jadwal dan absensi ekskul bisa dikelola." });
  }
  return out;
};

/** Siswa/orang tua: status kehadiran anak hari ini (selain Hadir). */
const kehadiranAnak: Rule = async (_u, today) => {
  const a = await rows(sb().from("attendances").select("status, notes").eq("date", today).limit(1));
  if (!a.length || a[0].status === "Hadir") return [];
  return [{
    id: `anak:${today}:${a[0].status}`, kind: "anak", tone: a[0].status === "Alpa" ? "red" : "sky", href: "/dashboard",
    title: `Hari ini tercatat ${a[0].status}`, body: a[0].notes ? String(a[0].notes) : "Hubungi wali kelas jika data ini keliru.",
  }];
};

const RULES: Record<Role, Rule[]> = {
  admin: [absensiBelumDiisi, alpaBerulang, pelanggaranBaru, programSegera, inklusiTanpaCatatan, dataBelumLengkap, ekskulPerhatian],
  guru: [absensiBelumDiisi, alpaBerulang, programSegera],
  bk_inklusi: [pelanggaranBaru, inklusiTanpaCatatan, programSegera],
  pembina_ekskul: [ekskulPerhatian, programSegera],
  siswa_ortu: [kehadiranAnak, programSegera],
};

const SEVERITY = { red: 0, amber: 1, sky: 2 } as const;

export async function fetchNotifications(user: Who): Promise<Notif[]> {
  if (isDemoMode) return demoNotifications(user.role);
  const today = todayISO();
  const rules = RULES[user.role] ?? [];
  const res = await Promise.allSettled(rules.map((r) => r(user, today)));
  // Gagal sebagian = tetap tampilkan yang berhasil; gagal semua = beri tahu pengguna.
  if (rules.length && res.every((r) => r.status === "rejected")) {
    throw new Error((res[0] as PromiseRejectedResult).reason?.message ?? "Gagal memuat notifikasi");
  }
  return res.flatMap((r) => (r.status === "fulfilled" ? r.value : [])).sort((a, b) => SEVERITY[a.tone] - SEVERITY[b.tone]);
}

/* ------------------------------ mode demo ------------------------------ */
function demoNotifications(role: Role): Notif[] {
  const abs: Notif = { id: "demo:absensi", kind: "absensi", tone: "amber", href: "/absensi", title: "Absensi hari ini belum diisi (2 kelas)", body: "VII-B, IX-A" };
  const alpa: Notif = { id: "demo:alpa", kind: "alpa", tone: "red", href: "/absensi", title: "3 siswa Alpa 3 kali atau lebih", body: "Dalam 30 hari terakhir. Perlu tindak lanjut wali kelas." };
  const pel: Notif = { id: "demo:pelanggaran", kind: "pelanggaran", tone: "red", href: "/pelanggaran", title: "3 pelanggaran dicatat dalam 7 hari terakhir", body: "Terbaru: Perundungan verbal · 1 berat (≥20 poin)" };
  const prog: Notif = { id: "demo:program", kind: "program", tone: "amber", href: "/program", title: "Program segera berakhir", body: "Asesmen Sumatif Akhir Semester Ganjil (1 hari lagi)" };
  const ink: Notif = { id: "demo:inklusi", kind: "inklusi", tone: "sky", href: "/inklusi", title: "2 siswa inklusi belum punya catatan PPI", body: "Lengkapi ringkasan diagnosis dan akomodasi belajar." };
  const ek: Notif = { id: "demo:ekskul", kind: "ekskul", tone: "amber", href: "/ekskul", title: "4 anggota ekskul keaktifannya di bawah 60%", body: "Pramuka (3), Paduan Suara (1)" };
  const anak: Notif = { id: "demo:anak", kind: "anak", tone: "sky", href: "/dashboard", title: "Hari ini tercatat Izin", body: "Hubungi wali kelas jika data ini keliru." };
  const akun: Notif = { id: "demo:akun", kind: "akun", tone: "sky", href: "/pengaturan", title: "1 akun orang tua belum terhubung ke siswa", body: "Hubungkan di Pengaturan → Manajemen User agar mereka bisa melihat data anaknya." };
  return {
    admin: [alpa, pel, abs, prog, ink, akun],
    guru: [alpa, abs, prog],
    bk_inklusi: [pel, ink, prog],
    pembina_ekskul: [ek, prog],
    siswa_ortu: [anak, prog],
  }[role];
}
