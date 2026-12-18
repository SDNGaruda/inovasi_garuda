"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Minus, Plus, Save } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, ErrorNote, LoadingBlocks } from "@/components/state-views";
import { useRole } from "@/components/role-provider";
import {
  MAX_TP, fetchClasses, fetchGrades, fetchOwnGrades, fetchStudents, filledTps, saveGrades, taskOf, type GradeRow,
} from "@/lib/data";
import { useAsync } from "@/lib/use-async";
import { useOwnStudent, useSettings } from "@/lib/hooks";
import { isDemoMode } from "@/lib/supabase/client";
import { SUBJECTS } from "@/lib/dummy-data";
import { cn } from "@/lib/utils";

const clamp = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));
const TP_DEFAULT = 3; // jumlah kolom TP awal untuk mapel yang belum punya nilai
const EMPTY: GradeRow = { task: 0, mid: 0, fin: 0, tps: [] };

// Nilai dummy deterministik (hanya mode demo)
const seed = (id: string, subject: string): GradeRow => {
  let h = 0;
  for (const c of id + subject) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const f = (k: number) => 62 + ((h >> k) % 36);
  const tps = [f(1), f(3), f(7)];
  return { task: Math.round((tps[0] + tps[1] + tps[2]) / 3 * 100) / 100, mid: f(5), fin: f(9), tps };
};

function useWeights() {
  const s = useSettings().data;
  const w = { task: Number(s?.grade_weight_task ?? 30), mid: Number(s?.grade_weight_midterm ?? 30), fin: Number(s?.grade_weight_final ?? 40) };
  const avg = (r: GradeRow) => (taskOf(r) * w.task + r.mid * w.mid + r.fin * w.fin) / (w.task + w.mid + w.fin || 1);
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
    if (isDemoMode) return SUBJECTS.map((sub) => { const r = seed(s.id, sub); return { subject: sub, ...r, tps: r.tps as number[], avg: avg(r) }; });
    return fetchOwnGrades(s.id, semester);
  }, [s?.id, semester]);

  if (loading) return <LoadingBlocks />;
  if (!s) return <EmptyState title="Akun belum terhubung ke data siswa" hint="Hubungi admin sekolah." />;
  const rows = grades.data ?? [];
  return (
    <>
      <PageHeader title="Daftar Nilai" description={`${s.name} · Kelas ${s.className} · Semester ${semester} · Rata-rata TP ${w.task}% · UTS ${w.mid}% · UAS ${w.fin}%`} />
      <ErrorNote error={grades.error} />
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead><tr className="bg-slate-50/70 text-left text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Mata Pelajaran</th><th className="px-3">TP (rata-rata)</th><th className="px-3">UTS</th><th className="px-3">UAS</th><th className="px-5">Nilai Akhir</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.subject}><td className="px-5 py-2.5 font-medium text-slate-900">{r.subject}</td>
                  <td className="px-3">
                    {r.task}
                    {r.tps.length > 1 && <span className="mt-0.5 block text-[11px] text-slate-400">{r.tps.map((t, i) => `TP${i + 1}: ${t}`).join(" · ")}</span>}
                  </td>
                  <td className="px-3">{r.mid}</td><td className="px-3">{r.fin}</td>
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
  const [tpCount, setTpCount] = useState(TP_DEFAULT);
  const [loaded, setLoaded] = useState<Record<string, GradeRow>>({});
  const [edits, setEdits] = useState<Record<string, GradeRow>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);

  useEffect(() => { if (!cls && classes.data?.length) setCls(classes.data[0].name); }, [classes.data, cls]);
  const list = useMemo(() => (students.data ?? []).filter((s) => s.className === cls), [students.data, cls]);

  // Muat nilai tersimpan (tunda 400 ms agar tidak query tiap ketikan)
  useEffect(() => {
    setEdits({}); setLoaded({}); setMsg(null); setTpCount(TP_DEFAULT);
    if (!list.length || !subject.trim()) return;
    let alive = true;
    const t = setTimeout(() => {
      fetchGrades(list.map((s) => s.id), subject.trim(), semester)
        .then((m) => {
          if (!alive) return;
          setLoaded(m);
          // jumlah kolom TP mengikuti data tersimpan (terbanyak di kelas ini); bila belum ada, pakai bawaan
          const most = Math.max(0, ...Object.values(m).map((g) => g.tps.length));
          if (most > 0) setTpCount(Math.min(MAX_TP, most));
        })
        .catch((e) => alive && setMsg({ tone: "red", text: String(e.message ?? e) }));
    }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [list, subject, semester]);

  const row = (id: string): GradeRow => edits[id] ?? loaded[id] ?? (isDemoMode ? seed(id, subject) : EMPTY);

  // Kolom TP tidak boleh dikurangi di bawah TP terakhir yang sudah berisi nilai (agar tidak ada nilai tersembunyi)
  const minTp = useMemo(() => {
    let m = 1;
    for (const s of list) {
      const t = (edits[s.id] ?? loaded[s.id] ?? (isDemoMode ? seed(s.id, subject) : EMPTY)).tps;
      for (let i = t.length - 1; i >= 0; i--) if (t[i] != null) { m = Math.max(m, i + 1); break; }
    }
    return m;
  }, [list, edits, loaded, subject]);

  const setTp = (id: string, i: number, v: string) => {
    setMsg(null);
    const r = row(id);
    const tps = Array.from({ length: tpCount }, (_, k) => r.tps[k] ?? null);
    tps[i] = v.trim() === "" ? null : clamp(Number(v));
    setEdits((p) => ({ ...p, [id]: { ...r, tps, task: taskOf({ task: r.task, tps }) } }));
  };
  const setScore = (id: string, k: "mid" | "fin", v: string) => {
    setMsg(null);
    const r = row(id);
    setEdits((p) => ({ ...p, [id]: { ...r, tps: r.tps.slice(), [k]: clamp(Number(v)) } }));
  };

  // Enter / panah atas-bawah = pindah ke baris lain di kolom yang sama (input cepat seperti Excel)
  const nav = (e: React.KeyboardEvent<HTMLInputElement>, ri: number, ci: number) => {
    const d = e.key === "Enter" || e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    const next = document.querySelector<HTMLInputElement>(`[data-cell="${ri + d}:${ci}"]`);
    if (next) { e.preventDefault(); next.focus(); next.select(); }
  };

  const classAvg = list.length ? list.reduce((a, s) => a + avg(row(s.id)), 0) / list.length : 0;
  const changed = Object.keys(edits).length;
  const tpLabel = `TP ${w.task}%`;

  async function save() {
    setBusy(true); setMsg(null);
    const payload = Object.entries(edits).map(([student_id, g]) => ({
      student_id, ...g, tps: Array.from({ length: tpCount }, (_, k) => g.tps[k] ?? null),
    }));
    const r = await saveGrades(semester, subject, payload);
    setBusy(false);
    if (r.ok) {
      setLoaded((p) => ({ ...p, ...Object.fromEntries(payload.map((x) => [x.student_id, x])) })); setEdits({});
      setMsg({ tone: "emerald", text: `Nilai ${subject} kelas ${cls} tersimpan${isDemoMode ? " (mode demo)" : ""}.` });
    } else setMsg({ tone: "red", text: r.error ?? "Gagal menyimpan." });
  }

  return (
    <>
      <PageHeader
        title="Daftar Nilai"
        description={`Semester ${semester}. Nilai akhir otomatis: rata-rata TP ${w.task}% · UTS ${w.mid}% · UAS ${w.fin}% (bobot diatur admin). TP yang dikosongkan tidak dihitung sebagai 0.`}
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
              <div className="flex flex-wrap items-end gap-3">
                <div><label className="mb-1.5 block text-xs font-medium text-slate-600">Kelas</label>
                  <Select className="w-32" value={cls} onChange={(e) => setCls(e.target.value)}>{classes.data.map((c) => <option key={c.id}>{c.name}</option>)}</Select></div>
                <div><label className="mb-1.5 block text-xs font-medium text-slate-600">Mata pelajaran</label>
                  <Input list="subjects" className="w-56" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ketik / pilih mapel" />
                  <datalist id="subjects">{SUBJECTS.map((s) => <option key={s} value={s} />)}</datalist></div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">Jumlah TP</label>
                  <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-white">
                    <button type="button" aria-label="Kurangi TP" disabled={tpCount <= minTp} onClick={() => setTpCount((n) => Math.max(minTp, n - 1))}
                      title={tpCount <= minTp ? `TP${tpCount} sudah berisi nilai, kosongkan dulu untuk menguranginya` : undefined}
                      className="flex h-full w-9 items-center justify-center rounded-l-lg text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30"><Minus className="h-4 w-4" /></button>
                    <span className="w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite" data-testid="tp-count">{tpCount}</span>
                    <button type="button" aria-label="Tambah TP" disabled={tpCount >= MAX_TP} onClick={() => setTpCount((n) => Math.min(MAX_TP, n + 1))}
                      className="flex h-full w-9 items-center justify-center rounded-r-lg text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30"><Plus className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>
              <CardDescription>Rata-rata kelas: <b className="text-slate-900">{classAvg.toFixed(1)}</b></CardDescription>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm" style={{ minWidth: 300 + (tpCount + 3) * 76 }}>
              <thead><tr className="border-y border-slate-100 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
                <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2.5 sm:px-5">Siswa</th>
                {Array.from({ length: tpCount }, (_, i) => <th key={i} className="px-1 text-center">TP{i + 1}</th>)}
                <th className="px-2 text-center" title={`Rata-rata TP yang terisi, berbobot ${w.task}%`}>Rata TP</th>
                <th className="px-1 text-center">UTS</th><th className="px-1 text-center">UAS</th><th className="px-5">Nilai Akhir</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((s, ri) => {
                  const r = row(s.id); const a = avg(r); const edited = !!edits[s.id];
                  const hasTp = r.tps.length > 0 ? filledTps(r.tps) > 0 : r.task > 0;
                  return (
                    <tr key={s.id} className={edited ? "bg-brand-50" : ""}>
                      <td className={cn("sticky left-0 z-10 px-3 py-2 sm:px-5", edited ? "bg-brand-50" : "bg-white")}>
                        <div className="max-w-[7.5rem] sm:max-w-none"><p className="font-medium leading-tight text-slate-900">{s.name}</p><p className="text-xs text-slate-400">{s.nisn}</p></div>
                      </td>
                      {Array.from({ length: tpCount }, (_, i) => (
                        <td key={i} className="px-1">
                          <Input type="number" min={0} max={100} className="h-8 w-[4.25rem] px-1 text-center" value={r.tps[i] ?? ""} data-cell={`${ri}:${i}`}
                            onChange={(e) => setTp(s.id, i, e.target.value)} onKeyDown={(e) => nav(e, ri, i)} aria-label={`TP${i + 1} ${s.name}`} />
                        </td>
                      ))}
                      <td className="px-2 text-center text-xs font-medium tabular-nums text-slate-600" aria-label={`${tpLabel} ${s.name}`}>{hasTp ? taskOf(r).toFixed(1) : "—"}</td>
                      {(["mid", "fin"] as const).map((k, j) => (
                        <td key={k} className="px-1">
                          <Input type="number" min={0} max={100} className="h-8 w-[4.25rem] px-1 text-center" value={r[k]} data-cell={`${ri}:${tpCount + j}`}
                            onChange={(e) => setScore(s.id, k, e.target.value)} onKeyDown={(e) => nav(e, ri, tpCount + j)} aria-label={`${k === "mid" ? "UTS" : "UAS"} ${s.name}`} />
                        </td>
                      ))}
                      <td className={`px-5 font-semibold tabular-nums ${a < 70 && a > 0 ? "text-red-500" : "text-slate-900"}`}>{a.toFixed(1)}</td>
                    </tr>
                  );
                })}
                {list.length === 0 && <tr><td colSpan={tpCount + 5} className="px-5 py-10 text-center text-slate-400">Belum ada siswa di kelas ini.</td></tr>}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </>
  );
}
