"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCheck, Loader2, Save } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { FileUpload } from "@/components/file-upload";
import { EmptyState, ErrorNote, LoadingBlocks } from "@/components/state-views";
import { useRole } from "@/components/role-provider";
import { fetchAttendance, fetchClasses, fetchRecentAttendance, fetchStudents, saveAttendance, type AttStatus } from "@/lib/data";
import { useAsync } from "@/lib/use-async";
import { useOwnStudent } from "@/lib/hooks";
import { isDemoMode } from "@/lib/supabase/client";
import { cn, todayISO } from "@/lib/utils";

const STATUSES: { s: AttStatus; short: string; on: string }[] = [
  { s: "Hadir", short: "H", on: "bg-emerald-500 text-white border-emerald-500" },
  { s: "Sakit", short: "S", on: "bg-sky-500 text-white border-sky-500" },
  { s: "Izin", short: "I", on: "bg-amber-500 text-white border-amber-500" },
  { s: "Alpa", short: "A", on: "bg-red-500 text-white border-red-500" },
];
const TONE = { Hadir: "emerald", Sakit: "sky", Izin: "amber", Alpa: "red" } as const;

export default function AbsensiPage() {
  const { user } = useRole();
  return user?.role === "siswa_ortu" ? <OwnAttendance /> : <BulkAttendance />;
}

function BulkAttendance() {
  const classes = useAsync(fetchClasses);
  const students = useAsync(fetchStudents);
  const [cls, setCls] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState<Record<string, AttStatus>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);

  useEffect(() => { setDate(todayISO()); }, []);
  useEffect(() => { if (!cls && classes.data?.length) setCls(classes.data[0].name); }, [classes.data, cls]);

  const list = useMemo(() => (students.data ?? []).filter((s) => s.className === cls), [students.data, cls]);

  // Muat absensi yang sudah tersimpan untuk kelas + tanggal ini
  useEffect(() => {
    setStatus({}); setNotes({}); setFiles({}); setMsg(null);
    if (!date || !list.length) return;
    let alive = true;
    fetchAttendance(list.map((s) => s.id), date).then((m) => {
      if (!alive) return;
      setStatus(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.status])));
      setNotes(Object.fromEntries(Object.entries(m).filter(([, v]) => v.notes).map(([k, v]) => [k, v.notes as string])));
      setFiles(Object.fromEntries(Object.entries(m).filter(([, v]) => v.fileId).map(([k, v]) => [k, v.fileId as string])));
    }).catch((e) => alive && setMsg({ tone: "red", text: String(e.message ?? e) }));
    return () => { alive = false; };
  }, [list, date]);

  const get = (id: string): AttStatus => status[id] ?? "Hadir";
  const counts = useMemo(() => {
    const c: Record<AttStatus, number> = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
    list.forEach((s) => { c[status[s.id] ?? "Hadir"]++; });
    return c;
  }, [list, status]);

  async function save() {
    setBusy(true); setMsg(null);
    const rows = list.map((s) => {
      const st = get(s.id);
      return { student_id: s.id, status: st, notes: st === "Hadir" ? null : notes[s.id]?.trim() || null, gdrive_file_id: st === "Hadir" ? null : files[s.id] ?? null };
    });
    const r = await saveAttendance(date, rows);
    setBusy(false);
    setMsg(r.ok
      ? { tone: "emerald", text: `Absensi ${cls} tanggal ${date} tersimpan${isDemoMode ? " (mode demo: tidak dikirim ke database)" : ""}.` }
      : { tone: "red", text: r.error ?? "Gagal menyimpan." });
  }

  return (
    <>
      <PageHeader
        title="Absensi Siswa"
        description="Input cepat satu kelas dalam satu layar. Default: semua Hadir — ubah hanya yang tidak hadir."
        actions={
          <>
            <Button variant="outline" onClick={() => { setStatus({}); setNotes({}); setFiles({}); }}><CheckCheck className="h-4 w-4" />Semua Hadir</Button>
            <Button onClick={save} disabled={busy || !list.length}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Simpan Absensi</Button>
          </>
        }
      />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <ErrorNote error={classes.error ?? students.error} />

      {classes.loading || students.loading ? <LoadingBlocks /> : !classes.data?.length ? (
        <EmptyState title="Belum ada kelas" hint="Admin perlu mengimpor data siswa (menu Pengaturan) agar kelas dan siswa muncul di sini." />
      ) : (
        <Card>
          <CardHeader className="gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-wrap gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">Kelas</label>
                  <Select className="w-32" value={cls} onChange={(e) => setCls(e.target.value)}>
                    {classes.data.map((c) => <option key={c.id}>{c.name}</option>)}
                  </Select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">Tanggal</label>
                  <Input type="date" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STATUSES.map(({ s }) => <Badge key={s} tone={TONE[s]}>{s}: {counts[s]}</Badge>)}
              </div>
            </div>
          </CardHeader>

          {list.length === 0 ? <p className="border-t border-slate-100 p-8 text-center text-sm text-slate-400">Belum ada siswa di kelas ini.</p> : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {list.map((s, i) => {
                const st = get(s.id);
                return (
                  <div key={s.id} className="flex flex-col gap-2 px-5 py-3 lg:flex-row lg:items-center">
                    <div className="flex min-w-0 items-center gap-3 lg:w-72">
                      <span className="w-6 text-xs tabular-nums text-slate-400">{i + 1}</span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{s.name}</p>
                        <p className="text-xs text-slate-400">{s.nisn}</p>
                      </div>
                    </div>
                    <div className="flex gap-1.5" role="radiogroup" aria-label={`Status ${s.name}`}>
                      {STATUSES.map(({ s: opt, short, on }) => (
                        <button
                          key={opt} role="radio" aria-checked={st === opt} title={opt}
                          onClick={() => setStatus((p) => ({ ...p, [s.id]: opt }))}
                          className={cn("h-8 w-9 rounded-lg border text-xs font-semibold transition",
                            st === opt ? on : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50")}
                        >{short}</button>
                      ))}
                    </div>
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      {st !== "Hadir" && (
                        <>
                          <Input className="h-8 min-w-40 flex-1 text-xs" placeholder="Keterangan…" value={notes[s.id] ?? ""}
                            onChange={(e) => setNotes((p) => ({ ...p, [s.id]: e.target.value }))} />
                          {(st === "Sakit" || st === "Izin") && (
                            <FileUpload category="surat_izin" label={files[s.id] ? "Ganti surat" : "Surat"} onUploaded={(r) => setFiles((p) => ({ ...p, [s.id]: r.fileId }))} />
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </>
  );
}

function OwnAttendance() {
  const { student: s, loading } = useOwnStudent();
  const recent = useAsync(async () => {
    if (!s) return [];
    if (isDemoMode) {
      return Array.from({ length: 10 }, (_, i) => {
        const d = new Date(); d.setDate(d.getDate() - i - 1);
        return { date: d.toLocaleDateString("en-CA"), status: (i === 3 ? "Sakit" : i === 7 ? "Izin" : "Hadir") as AttStatus };
      });
    }
    return fetchRecentAttendance(s.id, 10);
  }, [s?.id]);

  if (loading) return <LoadingBlocks />;
  if (!s) return <EmptyState title="Akun belum terhubung ke data siswa" hint="Hubungi admin sekolah." />;
  const rows = recent.data ?? [];

  return (
    <>
      <PageHeader title="Absensi" description={`${s.name} · Kelas ${s.className}`} />
      <Card>
        <CardHeader><CardTitle>Riwayat 10 absensi terakhir</CardTitle><CardDescription>Kehadiran keseluruhan {s.attendance.toFixed(1)}%</CardDescription></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {rows.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Belum ada data absensi.</p>}
          {rows.map((d) => (
            <div key={d.date} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-slate-600">{new Date(d.date + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
              <Badge tone={TONE[d.status]}>{d.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
