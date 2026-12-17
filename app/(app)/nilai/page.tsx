"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, ErrorNote, LoadingBlocks } from "@/components/state-views";
import { useRole } from "@/components/role-provider";
import { fetchClasses, fetchGrades, fetchOwnGrades, fetchStudents, saveGrades, type GradeRow } from "@/lib/data";
import { useAsync } from "@/lib/use-async";
import { useOwnStudent, useSettings } from "@/lib/hooks";
import { isDemoMode } from "@/lib/supabase/client";
import { SUBJECTS } from "@/lib/dummy-data";

const clamp = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));

// Nilai dummy deterministik (hanya mode demo)
const seed = (id: string, subject: string): GradeRow => {
  let h = 0;
  for (const c of id + subject) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const f = (k: number) => 62 + ((h >> k) % 36);
  return { task: f(1), mid: f(5), fin: f(9) };
};

function useWeights() {
  const s = useSettings().data;
  const w = { task: Number(s?.grade_weight_task ?? 30), mid: Number(s?.grade_weight_midterm ?? 30), fin: Number(s?.grade_weight_final ?? 40) };
  const avg = (r: GradeRow) => (r.task * w.task + r.mid * w.mid + r.fin * w.fin) / (w.task + w.mid + w.fin || 1);
  return { w, avg, semester: s?.current_semester ?? "2026/2027-Ganjil" };
}

export default function NilaiPage() {
  const { user } = useRole();
  return user?.role === "siswa_ortu" ? <OwnGrades /> : <GradeEntry />;
}

function OwnGrades() {
  const { avg, w, semester } = useWeights();
  const { student: s, loading } = useOwnStudent();
  const grades = useAsync(async () => {
    if (!s) return [];
    if (isDemoMode) return SUBJECTS.map((sub) => { const r = seed(s.id, sub); return { subject: sub, ...r, avg: avg(r) }; });
    return fetchOwnGrades(s.id, semester);
  }, [s?.id, semester]);

  if (loading) return <LoadingBlocks />;
  if (!s) return <EmptyState title="Akun belum terhubung ke data siswa" hint="Hubungi admin sekolah." />;
  const rows = grades.data ?? [];
  return (
    <>
      <PageHeader title="Daftar Nilai" description={`${s.name} · Kelas ${s.className} · Semester ${semester} · Tugas ${w.task}% · UTS ${w.mid}% · UAS ${w.fin}%`} />
      <ErrorNote error={grades.error} />
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead><tr className="bg-slate-50/70 text-left text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Mata Pelajaran</th><th className="px-3">Tugas</th><th className="px-3">UTS</th><th className="px-3">UAS</th><th className="px-5">Rata-rata</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.subject}><td className="px-5 py-2.5 font-medium text-slate-900">{r.subject}</td>
                  <td className="px-3">{r.task}</td><td className="px-3">{r.mid}</td><td className="px-3">{r.fin}</td>
                  <td className="px-5 font-semibold">{r.avg.toFixed(1)}</td></tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Belum ada nilai pada semester ini.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

function GradeEntry() {
  const { avg, w, semester } = useWeights();
  const classes = useAsync(fetchClasses);
  const students = useAsync(fetchStudents);
  const [cls, setCls] = useState("");
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [loaded, setLoaded] = useState<Record<string, GradeRow>>({});
  const [edits, setEdits] = useState<Record<string, GradeRow>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);

  useEffect(() => { if (!cls && classes.data?.length) setCls(classes.data[0].name); }, [classes.data, cls]);
  const list = useMemo(() => (students.data ?? []).filter((s) => s.className === cls), [students.data, cls]);

  // Muat nilai tersimpan (tunda 400 ms agar tidak query tiap ketikan)
  useEffect(() => {
    setEdits({}); setLoaded({}); setMsg(null);
    if (!list.length || !subject.trim()) return;
    let alive = true;
    const t = setTimeout(() => {
      fetchGrades(list.map((s) => s.id), subject.trim(), semester)
        .then((m) => alive && setLoaded(m))
        .catch((e) => alive && setMsg({ tone: "red", text: String(e.message ?? e) }));
    }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [list, subject, semester]);

  const row = (id: string): GradeRow => edits[id] ?? loaded[id] ?? (isDemoMode ? seed(id, subject) : { task: 0, mid: 0, fin: 0 });
  const set = (id: string, k: keyof GradeRow, v: string) => {
    setMsg(null);
    setEdits((p) => ({ ...p, [id]: { ...row(id), [k]: clamp(Number(v)) } }));
  };
  const classAvg = list.length ? list.reduce((a, s) => a + avg(row(s.id)), 0) / list.length : 0;
  const changed = Object.keys(edits).length;

  async function save() {
    setBusy(true); setMsg(null);
    const r = await saveGrades(semester, subject, Object.entries(edits).map(([student_id, g]) => ({ student_id, ...g })));
    setBusy(false);
    if (r.ok) {
      setLoaded((p) => ({ ...p, ...edits })); setEdits({});
      setMsg({ tone: "emerald", text: `Nilai ${subject} kelas ${cls} tersimpan${isDemoMode ? " (mode demo)" : ""}.` });
    } else setMsg({ tone: "red", text: r.error ?? "Gagal menyimpan." });
  }

  return (
    <>
      <PageHeader
        title="Daftar Nilai"
        description={`Semester ${semester}. Rata-rata otomatis: Tugas ${w.task}% · UTS ${w.mid}% · UAS ${w.fin}% (bobot diatur admin).`}
        actions={<Button onClick={save} disabled={busy || changed === 0}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Simpan Nilai{changed ? ` (${changed})` : ""}</Button>}
      />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <ErrorNote error={classes.error ?? students.error} />

      {classes.loading || students.loading ? <LoadingBlocks /> : !classes.data?.length ? (
        <EmptyState title="Belum ada kelas" hint="Admin perlu mengimpor data siswa (menu Pengaturan) lebih dulu." />
      ) : (
        <Card>
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-wrap gap-3">
                <div><label className="mb-1.5 block text-xs font-medium text-slate-600">Kelas</label>
                  <Select className="w-32" value={cls} onChange={(e) => setCls(e.target.value)}>{classes.data.map((c) => <option key={c.id}>{c.name}</option>)}</Select></div>
                <div><label className="mb-1.5 block text-xs font-medium text-slate-600">Mata pelajaran</label>
                  <Input list="subjects" className="w-56" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ketik / pilih mapel" />
                  <datalist id="subjects">{SUBJECTS.map((s) => <option key={s} value={s} />)}</datalist></div>
              </div>
              <CardDescription>Rata-rata kelas: <b className="text-slate-900">{classAvg.toFixed(1)}</b></CardDescription>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[620px] text-sm">
              <thead><tr className="border-y border-slate-100 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
                <th className="px-5 py-2.5">Siswa</th><th className="px-2">Tugas</th><th className="px-2">UTS</th><th className="px-2">UAS</th><th className="px-5">Rata-rata</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((s) => { const r = row(s.id); const a = avg(r); return (
                  <tr key={s.id} className={edits[s.id] ? "bg-emerald-50/40" : ""}>
                    <td className="px-5 py-2"><p className="font-medium text-slate-900">{s.name}</p><p className="text-xs text-slate-400">{s.nisn}</p></td>
                    {(["task", "mid", "fin"] as const).map((k) => (
                      <td key={k} className="px-2"><Input type="number" min={0} max={100} className="h-8 w-20 text-center" value={r[k]} onChange={(e) => set(s.id, k, e.target.value)} aria-label={`${k} ${s.name}`} /></td>
                    ))}
                    <td className={`px-5 font-semibold tabular-nums ${a < 70 && a > 0 ? "text-red-500" : "text-slate-900"}`}>{a.toFixed(1)}</td>
                  </tr>
                ); })}
                {list.length === 0 && <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Belum ada siswa di kelas ini.</td></tr>}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </>
  );
}
