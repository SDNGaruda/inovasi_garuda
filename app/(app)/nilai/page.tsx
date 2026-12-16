"use client";

import { useEffect, useMemo, useState } from "react";
import { Save } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useRole } from "@/components/role-provider";
import { getSettings } from "@/lib/settings";
import { CLASSES, OWN_STUDENT, STUDENTS, SUBJECTS } from "@/lib/dummy-data";

type Row = { task: number; mid: number; fin: number };
const clamp = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));

// Nilai dummy deterministik per (siswa, mapel)
const seed = (id: string, subject: string): Row => {
  let h = 0;
  for (const c of id + subject) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const f = (k: number) => 62 + ((h >> k) % 36);
  return { task: f(1), mid: f(5), fin: f(9) };
};

export default function NilaiPage() {
  const { user } = useRole();
  const [w, setW] = useState({ task: 30, mid: 30, fin: 40 });

  useEffect(() => {
    getSettings().then((s) => setW({ task: Number(s.grade_weight_task), mid: Number(s.grade_weight_midterm), fin: Number(s.grade_weight_final) })).catch(() => {});
  }, []);

  const avg = (r: Row) => {
    const t = w.task + w.mid + w.fin || 1;
    return (r.task * w.task + r.mid * w.mid + r.fin * w.fin) / t;
  };

  if (user?.role === "siswa_ortu") {
    const s = OWN_STUDENT;
    return (
      <>
        <PageHeader title="Daftar Nilai" description={`${s.name} · Kelas ${s.className} · Semester Ganjil 2026/2027`} />
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead><tr className="bg-slate-50/70 text-left text-xs font-medium text-slate-500">
                <th className="px-5 py-2.5">Mata Pelajaran</th><th className="px-3">Tugas</th><th className="px-3">UTS</th><th className="px-3">UAS</th><th className="px-5">Rata-rata</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {SUBJECTS.map((sub) => { const r = seed(s.id, sub); return (
                  <tr key={sub}><td className="px-5 py-2.5 font-medium text-slate-900">{sub}</td>
                    <td className="px-3">{r.task}</td><td className="px-3">{r.mid}</td><td className="px-3">{r.fin}</td>
                    <td className="px-5 font-semibold">{avg(r).toFixed(1)}</td></tr>
                ); })}
              </tbody>
            </table>
          </div>
        </Card>
      </>
    );
  }
  return <GradeEntry avg={avg} w={w} />;
}

function GradeEntry({ avg, w }: { avg: (r: Row) => number; w: { task: number; mid: number; fin: number } }) {
  const [cls, setCls] = useState<string>(CLASSES[0]);
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [edits, setEdits] = useState<Record<string, Row>>({});
  const [saved, setSaved] = useState(false);

  const students = useMemo(() => STUDENTS.filter((s) => s.className === cls), [cls]);
  const row = (id: string): Row => edits[`${id}|${subject}`] ?? seed(id, subject);
  const set = (id: string, k: keyof Row, v: string) => {
    setSaved(false);
    setEdits((p) => ({ ...p, [`${id}|${subject}`]: { ...row(id), [k]: clamp(Number(v)) } }));
  };

  const classAvg = students.length ? students.reduce((a, s) => a + avg(row(s.id)), 0) / students.length : 0;

  return (
    <>
      <PageHeader
        title="Daftar Nilai"
        description={`Rata-rata dihitung otomatis: Tugas ${w.task}% · UTS ${w.mid}% · UAS ${w.fin}% (bobot diatur admin).`}
        actions={<Button onClick={() => setSaved(true)}><Save className="h-4 w-4" />Simpan Nilai</Button>}
      />
      {saved && <Notice tone="emerald">Nilai {subject} kelas {cls} tersimpan (mode demo).</Notice>}
      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-wrap gap-3">
              <div><label className="mb-1.5 block text-xs font-medium text-slate-600">Kelas</label>
                <Select className="w-32" value={cls} onChange={(e) => setCls(e.target.value)}>{CLASSES.map((c) => <option key={c}>{c}</option>)}</Select></div>
              <div><label className="mb-1.5 block text-xs font-medium text-slate-600">Mata pelajaran</label>
                <Select className="w-52" value={subject} onChange={(e) => setSubject(e.target.value)}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</Select></div>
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
              {students.map((s) => { const r = row(s.id); const a = avg(r); return (
                <tr key={s.id}>
                  <td className="px-5 py-2"><p className="font-medium text-slate-900">{s.name}</p><p className="text-xs text-slate-400">{s.nisn}</p></td>
                  {(["task", "mid", "fin"] as const).map((k) => (
                    <td key={k} className="px-2"><Input type="number" min={0} max={100} className="h-8 w-20 text-center" value={r[k]} onChange={(e) => set(s.id, k, e.target.value)} aria-label={`${k} ${s.name}`} /></td>
                  ))}
                  <td className={`px-5 font-semibold tabular-nums ${a < 70 ? "text-red-500" : "text-slate-900"}`}>{a.toFixed(1)}</td>
                </tr>
              ); })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </>
  );
}
