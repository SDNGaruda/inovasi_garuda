"use client";

import { useEffect, useMemo, useState } from "react";
import { FileText, Loader2, Save, Trash2 } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { FileUpload } from "@/components/file-upload";
import { ErrorNote, LoadingBlocks } from "@/components/state-views";
import { addViolation, deleteViolation, fetchClasses, fetchStudents, fetchViolations } from "@/lib/data";
import { useAsync } from "@/lib/use-async";
import { isDemoMode } from "@/lib/supabase/client";
import { todayISO } from "@/lib/utils";

const TYPES = [
  { label: "Terlambat berulang", points: 5 }, { label: "Atribut tidak lengkap", points: 3 },
  { label: "Membolos jam pelajaran", points: 10 }, { label: "Membawa gawai saat ujian", points: 15 },
  { label: "Perundungan verbal", points: 20 }, { label: "Perkelahian", points: 30 },
  { label: "Lainnya", points: 5 },
];

export default function PelanggaranPage() {
  const classes = useAsync(fetchClasses);
  const students = useAsync(fetchStudents);
  const violations = useAsync(fetchViolations);

  const [cls, setCls] = useState("");
  const [studentId, setStudentId] = useState("");
  const [date, setDate] = useState("");
  const [type, setType] = useState(TYPES[0].label);
  const [points, setPoints] = useState(TYPES[0].points);
  const [chronology, setChronology] = useState("");
  const [action, setAction] = useState("");
  const [file, setFile] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);

  useEffect(() => { setDate(todayISO()); }, []);
  useEffect(() => { if (!cls && classes.data?.length) setCls(classes.data[0].name); }, [classes.data, cls]);
  const list = useMemo(() => (students.data ?? []).filter((s) => s.className === cls), [students.data, cls]);
  useEffect(() => { setStudentId(list[0]?.id ?? ""); }, [list]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId) { setMsg({ tone: "red", text: "Pilih siswa terlebih dahulu." }); return; }
    setBusy(true); setMsg(null);
    const r = await addViolation({ student_id: studentId, date, type, points, chronology, action, file });
    setBusy(false);
    if (r.ok) {
      setMsg({ tone: "emerald", text: "Pelanggaran tersimpan" + (isDemoMode ? " (mode demo: tidak disimpan)." : ". Skor Kedisiplinan siswa diperbarui otomatis.") });
      setChronology(""); setAction(""); setFile(null); violations.reload(); students.reload();
    } else setMsg({ tone: "red", text: r.error ?? "Gagal menyimpan." });
  }

  async function remove(id: string) {
    if (!confirm("Hapus catatan pelanggaran ini? Poin siswa akan berkurang.")) return;
    const r = await deleteViolation(id);
    setMsg(r.ok ? { tone: "emerald", text: "Catatan dihapus." } : { tone: "red", text: r.error ?? "Gagal." });
    if (r.ok) { violations.reload(); students.reload(); }
  }

  return (
    <>
      <PageHeader title="Tindak Pelanggaran" description="Catat pelanggaran terstruktur. Poin otomatis mengurangi skor Kedisiplinan (100 − total poin)." />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <ErrorNote error={classes.error ?? students.error ?? violations.error} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Form Pencatatan</CardTitle><CardDescription>Bukti diunggah ke folder khusus di Google Drive.</CardDescription></CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={submit}>
              <div className="grid grid-cols-3 gap-3">
                <div><Label>Kelas</Label><Select value={cls} onChange={(e) => setCls(e.target.value)}>{(classes.data ?? []).map((c) => <option key={c.id}>{c.name}</option>)}</Select></div>
                <div className="col-span-2"><Label>Siswa</Label>
                  <Select required value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                    {list.length === 0 && <option value="">— tidak ada siswa —</option>}
                    {list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </Select></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Tanggal</Label><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></div>
                <div><Label>Poin</Label><Input type="number" min={0} max={100} required value={points} onChange={(e) => setPoints(Math.max(0, Number(e.target.value)))} /></div>
              </div>
              <div><Label>Jenis pelanggaran</Label>
                <Select value={type} onChange={(e) => { setType(e.target.value); setPoints(TYPES.find((t) => t.label === e.target.value)?.points ?? 0); }}>
                  {TYPES.map((t) => <option key={t.label}>{t.label}</option>)}</Select></div>
              <div><Label>Kronologi</Label><Textarea rows={3} placeholder="Uraian kejadian…" value={chronology} onChange={(e) => setChronology(e.target.value)} /></div>
              <div><Label>Tindakan</Label><Textarea rows={2} placeholder="Pembinaan / sanksi yang diberikan…" value={action} onChange={(e) => setAction(e.target.value)} /></div>
              <div><Label>Bukti (PDF/JPG/PNG)</Label><FileUpload category="bukti_pelanggaran" label={file ? "Ganti bukti" : "Unggah bukti"} onUploaded={(r) => setFile(r.fileId)} /></div>
              <Button type="submit" className="w-full" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Simpan</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Pelanggaran Terbaru</CardTitle></CardHeader>
          {violations.loading ? <div className="p-5"><LoadingBlocks rows={3} /></div> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead><tr className="border-y border-slate-100 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
                  <th className="px-5 py-2.5">Siswa</th><th className="px-3">Jenis</th><th className="px-3">Poin</th><th className="px-3">Tindakan</th><th className="px-5" />
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {(violations.data ?? []).map((v) => (
                    <tr key={v.id}>
                      <td className="px-5 py-3"><p className="font-medium text-slate-900">{v.student}</p><p className="text-xs text-slate-400">{v.cls} · {v.date}</p></td>
                      <td className="px-3 text-slate-600">{v.type}</td>
                      <td className="px-3"><Badge tone={v.points >= 20 ? "red" : v.points >= 10 ? "amber" : "slate"}>{v.points}</Badge></td>
                      <td className="px-3 text-slate-500">{v.action}</td>
                      <td className="px-5">
                        <div className="flex items-center justify-end gap-2">
                          {v.file && !isDemoMode && <a href={`/api/gdrive-file/${encodeURIComponent(v.file)}?cat=bukti_pelanggaran`} target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-emerald-600" aria-label="Lihat bukti"><FileText className="h-4 w-4" /></a>}
                          <button onClick={() => remove(v.id)} className="text-slate-300 hover:text-red-500" aria-label="Hapus"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!(violations.data ?? []).length && <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Belum ada pelanggaran tercatat.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
