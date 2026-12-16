"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { FileUpload } from "@/components/file-upload";
import { STUDENTS, VIOLATIONS } from "@/lib/dummy-data";

const TYPES = [
  { label: "Terlambat berulang", points: 5 }, { label: "Atribut tidak lengkap", points: 3 },
  { label: "Membolos jam pelajaran", points: 10 }, { label: "Membawa gawai saat ujian", points: 15 },
  { label: "Perundungan verbal", points: 20 }, { label: "Perkelahian", points: 30 },
];

export default function PelanggaranPage() {
  const [type, setType] = useState(TYPES[0]);
  const [saved, setSaved] = useState(false);

  return (
    <>
      <PageHeader title="Tindak Pelanggaran" description="Catat pelanggaran terstruktur. Poin otomatis mengurangi skor Kedisiplinan (100 − total poin)." />
      {saved && <Notice tone="emerald">Pelanggaran tersimpan (mode demo).</Notice>}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Form Pencatatan</CardTitle><CardDescription>Bukti diunggah ke folder khusus di Google Drive.</CardDescription></CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setSaved(true); }}>
              <div><Label>Siswa</Label>
                <Select required>{STUDENTS.slice(0, 40).map((s) => <option key={s.id}>{s.name} — {s.className}</option>)}</Select></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Tanggal</Label><Input type="date" required /></div>
                <div><Label>Poin</Label><Input type="number" min={0} value={type.points} readOnly /></div>
              </div>
              <div><Label>Jenis pelanggaran</Label>
                <Select value={type.label} onChange={(e) => setType(TYPES.find((t) => t.label === e.target.value) ?? TYPES[0])}>
                  {TYPES.map((t) => <option key={t.label}>{t.label}</option>)}</Select></div>
              <div><Label>Kronologi</Label><Textarea rows={3} placeholder="Uraian kejadian…" /></div>
              <div><Label>Tindakan</Label><Textarea rows={2} placeholder="Pembinaan / sanksi yang diberikan…" /></div>
              <div><Label>Bukti (PDF/JPG)</Label><FileUpload category="bukti_pelanggaran" label="Unggah bukti" /></div>
              <Button type="submit" className="w-full"><Save className="h-4 w-4" />Simpan</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Pelanggaran Terbaru</CardTitle></CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-y border-slate-100 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
                <th className="px-5 py-2.5">Siswa</th><th className="px-3">Jenis</th><th className="px-3">Poin</th><th className="px-5">Tindakan</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {VIOLATIONS.map((v) => (
                  <tr key={v.id}>
                    <td className="px-5 py-3"><p className="font-medium text-slate-900">{v.student}</p><p className="text-xs text-slate-400">{v.cls} · {v.date}</p></td>
                    <td className="px-3 text-slate-600">{v.type}</td>
                    <td className="px-3"><Badge tone={v.points >= 20 ? "red" : v.points >= 10 ? "amber" : "slate"}>{v.points}</Badge></td>
                    <td className="px-5 text-slate-500">{v.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
