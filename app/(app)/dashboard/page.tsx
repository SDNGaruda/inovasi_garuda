"use client";

import { useEffect, useMemo, useState } from "react";
import { Medal, Trophy, UserCheck, Users, GraduationCap } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/skeleton";
import { ClassBarChart, PerformanceDonut } from "@/components/charts";
import { StudentTable } from "@/components/student-table";
import { useRole } from "@/components/role-provider";
import { getSettings } from "@/lib/settings";
import {
  CLASSES, DEFAULT_WEIGHTS, EKSKUL, OWN_STUDENT, STUDENTS, TODAY_ATTENDANCE_PCT, TOTAL_STAFF,
  TOTAL_STUDENTS, avg, discipline, performanceIndex, type Weights,
} from "@/lib/dummy-data";

export default function DashboardPage() {
  const { user } = useRole();
  const [weights, setWeights] = useState<Weights>(DEFAULT_WEIGHTS);

  useEffect(() => {
    getSettings().then((s) =>
      setWeights({
        academic: Number(s.weight_academic), attendance: Number(s.weight_attendance),
        ekskul: Number(s.weight_extracurricular), discipline: Number(s.weight_discipline),
      })).catch(() => {});
  }, []);

  const stats = useMemo(() => {
    const total = weights.academic + weights.attendance + weights.ekskul + weights.discipline || 1;
    const a = avg(STUDENTS.map((s) => s.academic));
    const t = avg(STUDENTS.map((s) => s.attendance));
    const e = avg(STUDENTS.map((s) => s.ekskulRate));
    const d = avg(STUDENTS.map(discipline));
    const slices = [
      { name: "Akademik", avg: a, value: (a * weights.academic) / total, color: "#0EA5E9" },
      { name: "Absensi", avg: t, value: (t * weights.attendance) / total, color: "#10B981" },
      { name: "Ekskul", avg: e, value: (e * weights.ekskul) / total, color: "#8B5CF6" },
      { name: "Kedisiplinan", avg: d, value: (d * weights.discipline) / total, color: "#F59E0B" },
    ];
    const overall = slices.reduce((x, s) => x + s.value, 0);
    const perClass = CLASSES.map((c) => ({
      name: c,
      value: avg(STUDENTS.filter((s) => s.className === c).map((s) => performanceIndex(s, weights))),
    }));
    return { slices, overall, perClass };
  }, [weights]);

  if (user?.role === "siswa_ortu") return <OwnSummary weights={weights} />;

  return (
    <>
      <PageHeader title="Dashboard" description="Ringkasan capaian siswa seluruh sekolah. Data di bawah adalah data demo." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Siswa" value={TOTAL_STUDENTS.toLocaleString("id-ID")} hint="Kelas VII – IX" icon={Users} tint="emerald" />
        <StatCard title="Total Guru & Staf" value={String(TOTAL_STAFF)} hint="Aktif tahun ini" icon={GraduationCap} tint="sky" />
        <StatCard title="Kehadiran Hari Ini" value={`${TODAY_ATTENDANCE_PCT}%`} hint="Siswa hadir" icon={UserCheck} tint="violet" />
        <StatCard title="Ekskul Aktif" value={String(EKSKUL.length)} hint="Kegiatan berjalan" icon={Trophy} tint="amber" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Rincian Indeks Prestasi Sekolah</CardTitle>
            <CardDescription>Kontribusi berbobot tiap komponen ({weights.academic}/{weights.attendance}/{weights.ekskul}/{weights.discipline})</CardDescription>
          </CardHeader>
          <CardContent><PerformanceDonut data={stats.slices} total={stats.overall} /></CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Indeks Prestasi per Kelas</CardTitle>
            <CardDescription>Rata-rata Indeks Prestasi, Kelas VII – IX</CardDescription>
          </CardHeader>
          <CardContent><ClassBarChart data={stats.perClass} /></CardContent>
        </Card>
      </div>

      <div className="mt-4">
        <StudentTable students={STUDENTS} weights={weights} />
      </div>
    </>
  );
}

/** Tampilan siswa_ortu: hanya data anaknya sendiri. */
function OwnSummary({ weights }: { weights: Weights }) {
  const s = OWN_STUDENT;
  const idx = performanceIndex(s, weights);
  const classmates = STUDENTS.filter((x) => x.className === s.className)
    .map((x) => performanceIndex(x, weights)).sort((a, b) => b - a);
  const rank = classmates.indexOf(idx) + 1;

  const parts = [
    { label: "Rata-rata Akademik", value: s.academic, weight: weights.academic, bar: "bg-sky-500" },
    { label: "Kehadiran", value: s.attendance, weight: weights.attendance, bar: "bg-emerald-500" },
    { label: "Keaktifan Ekskul", value: s.ekskulRate, weight: weights.ekskul, bar: "bg-violet-500" },
    { label: "Kedisiplinan", value: discipline(s), weight: weights.discipline, bar: "bg-amber-500" },
  ];

  return (
    <>
      <PageHeader title="Ringkasan Siswa" description={`${s.name} · Kelas ${s.className} · NISN ${s.nisn}`} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">Indeks Prestasi</p>
          <p className="mt-2 text-5xl font-semibold tracking-tight text-emerald-600">{idx.toFixed(1)}%</p>
          <div className="mt-4 flex items-center gap-2 text-sm text-slate-600">
            <Medal className="h-4 w-4 text-amber-500" /> Peringkat {rank} dari {classmates.length} di kelas
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {s.ekskul.map((e) => <Badge key={e} tone="sky">{e}</Badge>)}
            {s.violationPoints > 0 && <Badge tone="amber">{s.violationPoints} poin pelanggaran</Badge>}
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Rincian Komponen</CardTitle><CardDescription>Nilai tiap komponen dan bobotnya</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {parts.map((p) => (
              <div key={p.label}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="text-slate-600">{p.label} <span className="text-xs text-slate-400">· bobot {p.weight}%</span></span>
                  <span className="font-medium text-slate-900">{p.value.toFixed(1)}%</span>
                </div>
                <ProgressBar value={p.value} barClass={p.bar} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
