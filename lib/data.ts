"use client";
// Lapisan data: satu tempat untuk semua akses Supabase.
// Mode demo mengembalikan data dummy (dan menganggap penulisan berhasil tanpa menyimpan).
import { createClient, isDemoMode } from "@/lib/supabase/client";
import {
  CLASSES, EKSKUL, INCLUSION_NOTES, PROGRAMS, STUDENTS, TODAY_ATTENDANCE_PCT,
  TOTAL_STAFF, TOTAL_STUDENTS, VIOLATIONS, type Student,
} from "@/lib/dummy-data";
import type { StudentCsvRow } from "@/lib/csv";
import { todayISO } from "@/lib/utils";

export type Result = { ok: boolean; error?: string };
const sb = () => createClient();

export function friendlyError(msg: string): string {
  if (/row-level security|permission denied/i.test(msg)) return "Anda tidak punya izin untuk tindakan ini (periksa role atau penugasan kelas Anda).";
  if (/duplicate key|unique constraint/i.test(msg)) return "Data sudah ada (duplikat).";
  return msg;
}
const done = (error: { message: string } | null): Result => {
  if (error) return { ok: false, error: friendlyError(error.message) };
  // beri tahu lonceng notifikasi agar menyegarkan diri setelah data berubah
  if (typeof window !== "undefined") window.dispatchEvent(new Event("sipantas:data-changed"));
  return { ok: true };
};
const must = <T,>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(friendlyError(r.error.message));
  return (r.data ?? ([] as unknown)) as T;
};
/** Embed PostgREST bisa berupa objek atau array berisi satu objek. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (v: any) => (Array.isArray(v) ? v[0] ?? null : v ?? null);

/* ------------------------------ Kelas ------------------------------ */
const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
function level(name: string) {
  const m = name.trim().match(/^(\d+|[IVX]+(?![A-Za-z]))/i);
  if (!m) return 99;
  return /^\d+$/.test(m[1]) ? Number(m[1]) : ROMAN[m[1].toUpperCase()] ?? 99;
}
export const sortClasses = <T extends { name: string }>(a: T[]) =>
  [...a].sort((x, y) => level(x.name) - level(y.name) || x.name.localeCompare(y.name, "id", { numeric: true }));

export type ClassRow = { id: string; name: string };
export async function fetchClasses(): Promise<ClassRow[]> {
  if (isDemoMode) return CLASSES.map((n) => ({ id: n, name: n }));
  return sortClasses(must<ClassRow[]>(await sb().from("classes").select("id, name")));
}

/* ----------------------- Siswa + Indeks Prestasi ----------------------- */
export async function fetchStudents(): Promise<Student[]> {
  if (isDemoMode) return STUDENTS;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = must<any[]>(await sb().from("student_performance_index").select("*").order("full_name").limit(2000));
  return rows.map((r) => ({
    id: r.student_id, nisn: r.nisn, name: r.full_name, className: r.class_name ?? "—",
    gender: r.gender, isInclusion: !!r.is_inclusion, inclusionType: r.inclusion_type ?? "Reguler",
    ekskul: r.ekskul_names ? String(r.ekskul_names).split(", ") : [],
    violationPoints: Number(r.violation_points), academic: Number(r.academic_pct),
    attendance: Number(r.attendance_pct), ekskulRate: Number(r.extracurricular_pct),
  }));
}

export type Overview = { totalStudents: number; staff: number; todayPct: number | null; ekskulCount: number };
export async function fetchOverview(): Promise<Overview> {
  if (isDemoMode) return { totalStudents: TOTAL_STUDENTS, staff: TOTAL_STAFF, todayPct: TODAY_ATTENDANCE_PCT, ekskulCount: EKSKUL.length };
  const c = sb();
  const [s, st, e, a] = await Promise.all([
    c.from("students").select("id", { count: "exact", head: true }),
    c.from("profiles").select("id", { count: "exact", head: true }).neq("role", "siswa_ortu"),
    c.from("extracurriculars").select("id", { count: "exact", head: true }),
    c.from("attendances").select("status").eq("date", todayISO()),
  ]);
  const att = a.data ?? [];
  return {
    totalStudents: s.count ?? 0, staff: st.count ?? 0, ekskulCount: e.count ?? 0,
    todayPct: att.length ? (100 * att.filter((x) => x.status === "Hadir").length) / att.length : null,
  };
}

/* ------------------------------ Absensi ------------------------------ */
export type AttStatus = "Hadir" | "Sakit" | "Izin" | "Alpa";
export type AttRecord = { status: AttStatus; notes: string | null; fileId: string | null };

export async function fetchAttendance(studentIds: string[], date: string): Promise<Record<string, AttRecord>> {
  if (isDemoMode || !studentIds.length) return {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = must<any[]>(await sb().from("attendances").select("student_id, status, notes, gdrive_file_id").eq("date", date).in("student_id", studentIds));
  return Object.fromEntries(rows.map((r) => [r.student_id, { status: r.status, notes: r.notes, fileId: r.gdrive_file_id }]));
}

export async function saveAttendance(date: string, rows: { student_id: string; status: AttStatus; notes: string | null; gdrive_file_id: string | null }[]): Promise<Result> {
  if (isDemoMode) return { ok: true };
  const { error } = await sb().from("attendances").upsert(rows.map((r) => ({ ...r, date })), { onConflict: "student_id,date" });
  return done(error);
}

export async function fetchRecentAttendance(studentId: string, limit = 10): Promise<{ date: string; status: AttStatus }[]> {
  if (isDemoMode) return [];
  return must(await sb().from("attendances").select("date, status").eq("student_id", studentId).order("date", { ascending: false }).limit(limit));
}

/* ------------------------------- Nilai ------------------------------- */
/** tps = nilai TP1, TP2, … (null = belum diisi). `task` = rata-rata TP (diisi trigger di database). */
export type GradeRow = { task: number; mid: number; fin: number; tps: (number | null)[] };
export const MAX_TP = 12;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Nilai "TP" untuk perhitungan: rata-rata TP yang terisi (TP kosong tidak dihitung 0).
 *  Tanpa TP sama sekali → nilai tugas manual (data lama). Cermin dari trigger compute_average_score(). */
export function taskOf(r: Pick<GradeRow, "task" | "tps">): number {
  if (!r.tps.length) return r.task;
  const f = r.tps.filter((x): x is number => x != null);
  return f.length ? round2(f.reduce((a, b) => a + b, 0) / f.length) : 0;
}
/** Jumlah TP yang berisi nilai (untuk ringkasan). */
export const filledTps = (tps: (number | null)[]) => tps.filter((x) => x != null).length;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseTps(raw: any, task: number): (number | null)[] {
  const tps = Array.isArray(raw) ? raw.map((x) => (x == null ? null : Number(x))) : [];
  // Data lama (satu nilai tugas, tanpa rincian TP) ditampilkan sebagai TP1 agar tetap terlihat & rata-ratanya sama.
  return tps.length === 0 && task > 0 ? [task] : tps;
}

export async function fetchGrades(studentIds: string[], subject: string, semester: string): Promise<Record<string, GradeRow>> {
  if (isDemoMode || !studentIds.length || !subject) return {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = must<any[]>(await sb().from("grades").select("student_id, tp_scores, task_score, midterm_score, final_score").eq("subject_name", subject).eq("semester", semester).in("student_id", studentIds));
  return Object.fromEntries(rows.map((r) => {
    const task = Number(r.task_score);
    return [r.student_id, { task, mid: Number(r.midterm_score), fin: Number(r.final_score), tps: parseTps(r.tp_scores, task) }];
  }));
}

export async function saveGrades(semester: string, subject: string, rows: ({ student_id: string } & GradeRow)[]): Promise<Result> {
  if (isDemoMode) return { ok: true };
  if (!subject.trim()) return { ok: false, error: "Isi nama mata pelajaran." };
  const { error } = await sb().from("grades").upsert(
    rows.map((r) => ({
      student_id: r.student_id, subject_name: subject.trim(), semester,
      tp_scores: r.tps.slice(0, MAX_TP), task_score: taskOf(r), midterm_score: r.mid, final_score: r.fin,
    })),
    { onConflict: "student_id,subject_name,semester" });
  return done(error);
}

export type OwnGrade = { subject: string; task: number; mid: number; fin: number; tps: number[]; avg: number };
export async function fetchOwnGrades(studentId: string, semester: string): Promise<OwnGrade[]> {
  if (isDemoMode) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = must<any[]>(await sb().from("grades").select("subject_name, tp_scores, task_score, midterm_score, final_score, average_score").eq("student_id", studentId).eq("semester", semester).order("subject_name"));
  return rows.map((r) => ({
    subject: r.subject_name, task: Number(r.task_score), mid: Number(r.midterm_score), fin: Number(r.final_score), avg: Number(r.average_score),
    tps: Array.isArray(r.tp_scores) ? r.tp_scores.filter((x: unknown) => x != null).map(Number) : [],
  }));
}

/* ----------------------------- Program ----------------------------- */
export type ProgramStatus = "Direncanakan" | "Berjalan" | "Selesai";
export type Program = { id: string; title: string; description: string | null; start: string | null; end: string | null; status: ProgramStatus; file: string | null };

export function programProgress(p: Program): number {
  if (p.status === "Selesai") return 100;
  if (p.status === "Direncanakan" || !p.start || !p.end) return p.status === "Berjalan" ? 50 : 0;
  const a = new Date(p.start).getTime(), b = new Date(p.end).getTime(), n = Date.now();
  return b <= a ? 50 : Math.round(Math.min(95, Math.max(5, ((n - a) / (b - a)) * 100)));
}

export async function fetchPrograms(): Promise<Program[]> {
  if (isDemoMode) return PROGRAMS.map((p) => ({ id: p.id, title: p.title, description: p.description, start: p.start, end: p.end, status: p.status, file: null }));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = must<any[]>(await sb().from("school_programs").select("*").order("start_date", { ascending: false }));
  return rows.map((r) => ({ id: r.id, title: r.title, description: r.description, start: r.start_date, end: r.end_date, status: r.status, file: r.gdrive_proposal_url }));
}
export async function addProgram(p: { title: string; description: string; start: string; end: string; status: ProgramStatus }): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("school_programs").insert({ title: p.title, description: p.description || null, start_date: p.start || null, end_date: p.end || null, status: p.status })).error);
}
export async function updateProgram(id: string, patch: { status?: ProgramStatus; gdrive_proposal_url?: string }): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("school_programs").update(patch).eq("id", id)).error);
}
export async function deleteProgram(id: string): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("school_programs").delete().eq("id", id)).error);
}

/* ------------------------------ Ekskul ------------------------------ */
export type EkskulRow = { id: string; name: string; mentor: string | null; mentorId: string | null; schedule: string | null; members: number; rate: number };

export async function fetchEkskul(): Promise<EkskulRow[]> {
  if (isDemoMode) return EKSKUL.map((e) => ({ id: e.id, name: e.name, mentor: e.mentor, mentorId: null, schedule: e.schedule, members: e.members, rate: e.rate }));
  const c = sb();
  const [e, m] = await Promise.all([
    c.from("extracurriculars").select("id, name, schedule, mentor_id, profiles(full_name)").order("name"),
    c.from("extracurricular_members").select("ekskul_id, attendance_rate"),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mem = must<any[]>(m), ex = must<any[]>(e);
  return ex.map((x) => {
    const mine = mem.filter((y) => y.ekskul_id === x.id);
    return {
      id: x.id, name: x.name, schedule: x.schedule, mentorId: x.mentor_id, mentor: one(x.profiles)?.full_name ?? null,
      members: mine.length, rate: mine.length ? Math.round(mine.reduce((a, y) => a + Number(y.attendance_rate), 0) / mine.length) : 0,
    };
  });
}
export type Person = { id: string; name: string; role: string };
export async function fetchPeople(roles: string[]): Promise<Person[]> {
  if (isDemoMode) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = must<any[]>(await sb().from("profiles").select("id, full_name, role").in("role", roles).order("full_name"));
  return rows.map((r) => ({ id: r.id, name: r.full_name || "(tanpa nama)", role: r.role }));
}
export async function addEkskul(v: { name: string; schedule: string; mentor_id: string | null }): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("extracurriculars").insert({ name: v.name, schedule: v.schedule || null, mentor_id: v.mentor_id })).error);
}
export type MemberRow = { id: string; studentId: string; name: string; className: string; rate: number };
export async function fetchMembers(ekskulId: string): Promise<MemberRow[]> {
  if (isDemoMode) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = must<any[]>(await sb().from("extracurricular_members").select("id, student_id, attendance_rate, students(full_name, classes(name))").eq("ekskul_id", ekskulId));
  return rows.map((r) => ({ id: r.id, studentId: r.student_id, name: one(r.students)?.full_name ?? "?", className: one(one(r.students)?.classes)?.name ?? "—", rate: Number(r.attendance_rate) }))
    .sort((a, b) => a.name.localeCompare(b.name, "id"));
}
export async function addMember(ekskulId: string, studentId: string): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("extracurricular_members").insert({ ekskul_id: ekskulId, student_id: studentId })).error);
}
export async function setMemberRate(id: string, rate: number): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("extracurricular_members").update({ attendance_rate: Math.min(100, Math.max(0, rate)) }).eq("id", id)).error);
}
export async function removeMember(id: string): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("extracurricular_members").delete().eq("id", id)).error);
}

/* --------------------------- Pelanggaran --------------------------- */
export type ViolationRow = { id: string; student: string; cls: string; date: string; type: string; points: number; action: string | null; chronology: string | null; file: string | null };
export async function fetchViolations(): Promise<ViolationRow[]> {
  if (isDemoMode) return VIOLATIONS.map((v) => ({ id: v.id, student: v.student, cls: v.cls, date: v.date, type: v.type, points: v.points, action: v.action, chronology: null, file: null }));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = must<any[]>(await sb().from("violations").select("id, date, violation_type, points, chronology, action_taken, gdrive_evidence_url, students(full_name, classes(name))").order("date", { ascending: false }).limit(100));
  return rows.map((r) => ({ id: r.id, date: r.date, type: r.violation_type, points: r.points, action: r.action_taken, chronology: r.chronology, file: r.gdrive_evidence_url, student: one(r.students)?.full_name ?? "?", cls: one(one(r.students)?.classes)?.name ?? "—" }));
}
export async function addViolation(v: { student_id: string; date: string; type: string; points: number; chronology: string; action: string; file: string | null }): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("violations").insert({ student_id: v.student_id, date: v.date, violation_type: v.type, points: v.points, chronology: v.chronology || null, action_taken: v.action || null, gdrive_evidence_url: v.file })).error);
}
export async function deleteViolation(id: string): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("violations").delete().eq("id", id)).error);
}

/* ------------------------------ Inklusi ------------------------------ */
export type InclusionStudent = { id: string; name: string; nisn: string; cls: string; type: string; diagnosis: string; ppi: string; file: string | null };
export async function fetchInclusion(): Promise<InclusionStudent[]> {
  if (isDemoMode) {
    return STUDENTS.filter((s) => s.isInclusion).map((s) => ({
      id: s.id, name: s.name, nisn: s.nisn, cls: s.className, type: s.inclusionType,
      diagnosis: INCLUSION_NOTES[s.inclusionType]?.diagnosis ?? "", ppi: INCLUSION_NOTES[s.inclusionType]?.ppi ?? "", file: null,
    }));
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = must<any[]>(await sb().from("students").select("id, full_name, nisn, inclusion_type, classes(name), inclusion_records(diagnosis_summary, learning_accommodation, gdrive_assessment_pdf_url)").eq("is_inclusion", true).order("full_name"));
  return rows.map((r) => {
    const rec = one(r.inclusion_records);
    return { id: r.id, name: r.full_name, nisn: r.nisn, type: r.inclusion_type, cls: one(r.classes)?.name ?? "—", diagnosis: rec?.diagnosis_summary ?? "", ppi: rec?.learning_accommodation ?? "", file: rec?.gdrive_assessment_pdf_url ?? null };
  });
}
export async function saveInclusion(studentId: string, v: { diagnosis: string; ppi: string; file?: string | null }): Promise<Result> {
  if (isDemoMode) return { ok: true };
  const row: Record<string, unknown> = { student_id: studentId, diagnosis_summary: v.diagnosis || null, learning_accommodation: v.ppi || null };
  if (v.file) row.gdrive_assessment_pdf_url = v.file;
  return done((await sb().from("inclusion_records").upsert(row, { onConflict: "student_id" })).error);
}

/* -------------------- Master data & penugasan (admin) -------------------- */
export async function importStudents(rows: StudentCsvRow[], hasInclusion: boolean, onProgress?: (done: number) => void): Promise<Result & { created?: number; classesAdded?: number }> {
  if (isDemoMode) return { ok: true, created: rows.length, classesAdded: 0 };
  const c = sb();
  const names = [...new Set(rows.map((r) => r.class_name))];
  const existing = must<ClassRow[]>(await c.from("classes").select("id, name"));
  const have = new Set(existing.map((x) => x.name));
  const missing = names.filter((n) => !have.has(n));
  if (missing.length) {
    const r = await c.from("classes").insert(missing.map((name) => ({ name })));
    if (r.error) return done(r.error);
  }
  const map = new Map(must<ClassRow[]>(await c.from("classes").select("id, name")).map((x) => [x.name, x.id]));

  const payload = rows.map((r) => {
    const base: Record<string, unknown> = { nisn: r.nisn, full_name: r.full_name, class_id: map.get(r.class_name), gender: r.gender, parent_contact: r.parent_contact };
    if (hasInclusion) {
      const t = (r.inclusion ?? "").trim();
      const reg = !t || /^(reguler|regular|-|tidak)$/i.test(t);
      base.is_inclusion = !reg;
      base.inclusion_type = reg ? "Reguler" : t;
    }
    return base;
  });
  for (let i = 0; i < payload.length; i += 200) {
    const { error } = await c.from("students").upsert(payload.slice(i, i + 200), { onConflict: "nisn" });
    if (error) return done(error);
    onProgress?.(Math.min(i + 200, payload.length));
  }
  return { ok: true, created: rows.length, classesAdded: missing.length };
}

export type ClassAssign = { id: string; name: string; homeroomId: string | null; homeroom: string | null };
export type TeachAssign = { id: string; teacherId: string; teacher: string; classId: string; cls: string; subject: string };
export async function fetchAssignments(): Promise<{ classes: ClassAssign[]; teaching: TeachAssign[] }> {
  if (isDemoMode) return { classes: [], teaching: [] };
  const c = sb();
  const [cl, ta] = await Promise.all([
    c.from("classes").select("id, name, homeroom_teacher_id, profiles(full_name)"),
    c.from("teaching_assignments").select("id, teacher_id, class_id, subject_name, profiles(full_name), classes(name)"),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const classes = must<any[]>(cl).map((x) => ({ id: x.id, name: x.name, homeroomId: x.homeroom_teacher_id, homeroom: one(x.profiles)?.full_name ?? null }));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const teaching = must<any[]>(ta).map((x) => ({ id: x.id, teacherId: x.teacher_id, teacher: one(x.profiles)?.full_name ?? "?", classId: x.class_id, cls: one(x.classes)?.name ?? "?", subject: x.subject_name }));
  return { classes: sortClasses(classes), teaching: teaching.sort((a, b) => a.cls.localeCompare(b.cls, "id", { numeric: true })) };
}
export async function setHomeroom(classId: string, teacherId: string | null): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("classes").update({ homeroom_teacher_id: teacherId }).eq("id", classId)).error);
}
export async function addTeaching(teacherId: string, classId: string, subject: string): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("teaching_assignments").insert({ teacher_id: teacherId, class_id: classId, subject_name: subject.trim() })).error);
}
export async function removeTeaching(id: string): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("teaching_assignments").delete().eq("id", id)).error);
}

export type UserRow = { id: string; name: string; nip: string; role: string; studentId: string | null };
export async function fetchUsers(): Promise<UserRow[]> {
  if (isDemoMode) return [];
  const c = sb();
  const [p, s] = await Promise.all([
    c.from("profiles").select("id, full_name, nip_nisn, role").order("full_name"),
    c.from("students").select("id, profile_id").not("profile_id", "is", null),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const links = new Map(must<any[]>(s).map((x) => [x.profile_id, x.id]));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return must<any[]>(p).map((r) => ({ id: r.id, name: r.full_name ?? "", nip: r.nip_nisn ?? "", role: r.role, studentId: links.get(r.id) ?? null }));
}
export async function updateProfile(id: string, v: { full_name?: string; nip_nisn?: string | null; role?: string }): Promise<Result> {
  if (isDemoMode) return { ok: true };
  return done((await sb().from("profiles").update(v).eq("id", id)).error);
}
export async function linkStudent(profileId: string, studentId: string | null): Promise<Result> {
  if (isDemoMode) return { ok: true };
  const c = sb();
  const a = await c.from("students").update({ profile_id: null }).eq("profile_id", profileId);
  if (a.error) return done(a.error);
  if (!studentId) return { ok: true };
  return done((await c.from("students").update({ profile_id: profileId }).eq("id", studentId)).error);
}
