"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCheck, Save } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { FileUpload } from "@/components/file-upload";
import { useRole } from "@/components/role-provider";
import { CLASSES, OWN_STUDENT, STUDENTS } from "@/lib/dummy-data";
import { cn } from "@/lib/utils";

type Status = "Hadir" | "Sakit" | "Izin" | "Alpa";
const STATUSES: { s: Status; short: string; on: string }[] = [
  { s: "Hadir", short: "H", on: "bg-emerald-500 text-white border-emerald-500" },
  { s: "Sakit", short: "S", on: "bg-sky-500 text-white border-sky-500" },
  { s: "Izin", short: "I", on: "bg-amber-500 text-white border-amber-500" },
  { s: "Alpa", short: "A", on: "bg-red-500 text-white border-red-500" },
];
const TONE = { Hadir: "emerald", Sakit: "sky", Izin: "amber", Alpa: "red" } as const;

export default function AbsensiPage() {
  const { user } = useRole();
  if (user?.role === "siswa_ortu") return <OwnAttendance />;
  return <BulkAttendance />;
}

function BulkAttendance() {
  const [cls, setCls] = useState<string>(CLASSES[0]);
  const [date, setDate] = useState("");
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => { setDate(new Date().toISOString().slice(0, 10)); }, []);
  useEffect(() => { setSaved(false); }, [cls, date, status, notes]);

  const students = useMemo(() => STUDENTS.filter((s) => s.className === cls), [cls]);
  const get = (id: string): Status => status[id] ?? "Hadir";
  const counts = useMemo(() => {
    const c: Record<Status, number> = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
    students.forEach((s) => { c[status[s.id] ?? "Hadir"]++; });
    return c;
  }, [students, status]);

  return (
    <>
      <PageHeader
        title="Absensi Siswa"
        description="Input cepat satu kelas dalam satu layar. Default: semua Hadir — ubah hanya yang tidak hadir."
        actions={
          <>
            <Button variant="outline" onClick={() => setStatus({})}><CheckCheck className="h-4 w-4" />Semua Hadir</Button>
            <Button onClick={() => setSaved(true)}><Save className="h-4 w-4" />Simpan Absensi</Button>
          </>
        }
      />
      {saved && <Notice tone="emerald">Absensi {cls} tanggal {date} tersimpan (mode demo: data tidak dikirim ke database).</Notice>}

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-wrap gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">Kelas</label>
                <Select className="w-32" value={cls} onChange={(e) => setCls(e.target.value)}>
                  {CLASSES.map((c) => <option key={c}>{c}</option>)}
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

        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {students.map((s, i) => {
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
                        <FileUpload category="surat_izin" label="Surat" onUploaded={(r) => setFiles((p) => ({ ...p, [s.id]: r.fileId }))} />
                      )}
                      {files[s.id] && <span className="sr-only">Surat terunggah</span>}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}

function OwnAttendance() {
  const s = OWN_STUDENT;
  const days = Array.from({ length: 10 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - i - 1);
    const status: Status = i === 3 ? "Sakit" : i === 7 ? "Izin" : "Hadir";
    return { date: d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" }), status };
  });
  return (
    <>
      <PageHeader title="Absensi" description={`${s.name} · Kelas ${s.className}`} />
      <Card>
        <CardHeader><CardTitle>Riwayat 10 hari terakhir</CardTitle><CardDescription>Kehadiran keseluruhan {s.attendance.toFixed(1)}%</CardDescription></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {days.map((d) => (
            <div key={d.date} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-slate-600">{d.date}</span><Badge tone={TONE[d.status]}>{d.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
