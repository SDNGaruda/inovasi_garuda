"use client";

import { useEffect, useMemo, useState } from "react";
import { GraduationCap, Medal, Trophy, UserCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar, Skeleton } from "@/components/ui/skeleton";
import { ClassBarChart, PerformanceDonut } from "@/components/charts";
import { StudentTable } from "@/components/student-table";
import { EmptyState, ErrorNote } from "@/components/state-views";
import { useRole } from "@/components/role-provider";
import { isDemoMode } from "@/lib/supabase/client";
import { fetchClasses, fetchOverview, fetchStudents } from "@/lib/data";
import { useAsync } from "@/lib/use-async";
import { useOwnStudent } from "@/lib/hooks";
import { getSettings } from "@/lib/settings";
import { DEFAULT_WEIGHTS, STUDENTS, avg, discipline, performanceIndex, type Weights } from "@/lib/dummy-data";

function useWeights() {
  const [weights, setWeights] = useState<Weights>(DEFAULT_WEIGHTS);
  useEffect(() => {
    getSettings().then((s) => setWeights({
      academic: Number(s.weight_academic), attendance: Number(s.weight_attendance),
      ekskul: Number(s.weight_extracurricular), discipline: Number(s.weight_discipline),
    })).catch(() => {});
  }, []);
  return weights;
}

export default function DashboardPage() {
  const { user } = useRole();
  if (user?.role === "siswa_ortu") return <OwnSummary />;
  return <SchoolDashboard isAdmin={user?.role === "admin"} />;
}

function SchoolDashboard({ isAdmin }: { isAdmin: boolean }) {
  const weights = useWeights();
  const students = useAsync(fetchStudents);
  const classes = useAsync(fetchClasses);
  const overview = useAsync(fetchOverview);
  const list = useMemo(() => students.data ?? [], [students.data]);

  const stats = useMemo(() => {
    if (!list.length) return null;
    const total = weights.academic + weights.attendance + weights.ekskul + weights.discipline || 1;
    const a = avg(list.map((s) => s.academic)), t = avg(list.map((s) => s.attendance));
    const e = avg(list.map((s) => s.ekskulRate)), d = avg(list.map(discipline));
    const slices = [
      { name: "Akademik", avg: a, value: (a * weights.academic) / total, color: "#0EA5E9" },
      { name: "Absensi", avg: t, value: (t * weights.attendance) / total, color: "#10B981" },
      { name: "Ekskul", avg: e, value: (e * weights.ekskul) / total, color: "#8B5CF6" },
      { name: "Kedisiplinan", avg: d, value: (d * weights.discipline) / total, color: "#F59E0B" },
    ];
    const perClass = (classes.data ?? [])
      .map((c) => ({ name: c.name, list: list.filter((s) => s.className === c.name) }))
      .filter((c) => c.list.length)
      .map((c) => ({ name: c.name, value: avg(c.list.map((s) => performanceIndex(s, weights))) }));
    return { slices, overall: slices.reduce((x, s) => x + s.value, 0), perClass };
  }, [list, classes.data, weights]);

  const o = overview.data;
  const loading = students.loading || classes.loading;

  return (
    <>
      <PageHeader title="Dashboard" description={isDemoMode ? "Ringkasan capaian siswa seluruh sekolah. Data di bawah adalah data demo." : "Ringkasan capaian siswa seluruh sekolah."} />
      <ErrorNote error={students.error ?? classes.error ?? overview.error} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Siswa" value={o ? o.totalStudents.toLocaleString("id-ID") : "…"} hint="Seluruh kelas" icon={Users} tint="emerald" />
        <StatCard title="Total Guru & Staf" value={o ? String(o.staff) : "…"} hint="Akun staf aktif" icon={GraduationCap} tint="sky" />
        <StatCard title="Kehadiran Hari Ini" value={o ? (o.todayPct == null ? "—" : `${o.todayPct.toFixed(1)}%`) : "…"} hint={o && o.todayPct == null ? "Absensi hari ini belum diisi" : "Siswa hadir"} icon={UserCheck} tint="violet" />
        <StatCard title="Ekskul Aktif" value={o ? String(o.ekskulCount) : "…"} hint="Kegiatan terdaftar" icon={Trophy} tint="amber" />
      </div>

      {loading ? (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5"><Skeleton className="h-72 lg:col-span-2" /><Skeleton className="h-72 lg:col-span-3" /></div>
      ) : !stats ? (
        <div className="mt-4">
          <EmptyState
            title="Belum ada data siswa"
            hint="Impor daftar siswa lewat file CSV di menu Pengaturan agar grafik dan tabel capaian terisi."
            href={isAdmin ? "/pengaturan" : undefined} action="Buka Pengaturan"
          />
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Rincian Indeks Prestasi Sekolah</CardTitle>
                <CardDescription>Kontribusi berbobot tiap komponen ({weights.academic}/{weights.attendance}/{weights.ekskul}/{weights.discipline})</CardDescription>
              </CardHeader>
              <CardContent><PerformanceDonut data={stats.slices} total={stats.overall} /></CardContent>
            </Card>
            <Card className="lg:col-span-3">
              <CardHeader><CardTitle>Indeks Prestasi per Kelas</CardTitle><CardDescription>Rata-rata Indeks Prestasi tiap kelas</CardDescription></CardHeader>
              <CardContent><ClassBarChart data={stats.perClass} /></CardContent>
            </Card>
          </div>
          <div className="mt-4">
            <StudentTable students={list} weights={weights} classNames={(classes.data ?? []).map((c) => c.name)} />
          </div>
        </>
      )}
    </>
  );
}

/** Tampilan siswa_ortu: hanya data anaknya sendiri. */
function OwnSummary() {
  const weights = useWeights();
  const { student: s, loading, error } = useOwnStudent();

  if (loading) return <Skeleton className="h-72 w-full" />;
  if (!s) return (
    <>
      <ErrorNote error={error} />
      <EmptyState title="Akun belum terhubung ke data siswa" hint="Hubungi admin sekolah agar akun Anda dihubungkan ke data siswa." />
    </>
  );

  const idx = performanceIndex(s, weights);
  const peers = isDemoMode ? STUDENTS.filter((x) => x.className === s.className).map((x) => performanceIndex(x, weights)).sort((a, b) => b - a) : [];
  const rank = peers.indexOf(idx) + 1;
  const parts = [
    { label: "Rata-rata Akademik", value: s.academic, weight: weights.academic, bar: "bg-sky-500" },
    { label: "Kehadiran", value: s.attendance, weight: weights.attendance, bar: "bg-emerald-500" },
    { label: "Keaktifan Ekskul", value: s.ekskulRate, weight: weights.ekskul, bar: "bg-violet-500" },
    { label: "Kedisiplinan", value: discipline(s), weight: weights.discipline, bar: "bg-amber-500" },
  ];

  return (
    <>
      <PageHeader title="Ringkasan Siswa" description={`${s.name} · Kelas ${s.className} · NISN ${s.nisn}`} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">Indeks Prestasi</p>
          <p className="mt-2 text-5xl font-semibold tracking-tight text-emerald-600">{idx.toFixed(1)}%</p>
          {rank > 0 && <div className="mt-4 flex items-center gap-2 text-sm text-slate-600"><Medal className="h-4 w-4 text-amber-500" /> Peringkat {rank} dari {peers.length} di kelas</div>}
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
