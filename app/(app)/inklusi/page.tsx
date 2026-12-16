"use client";

import { useState } from "react";
import { Lock, Save } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { FileUpload } from "@/components/file-upload";
import { INCLUSION_NOTES, STUDENTS } from "@/lib/dummy-data";
import { cn } from "@/lib/utils";

const list = STUDENTS.filter((s) => s.isInclusion);

export default function InklusiPage() {
  const [sel, setSel] = useState(list[0]?.id);
  const [saved, setSaved] = useState(false);
  const cur = list.find((s) => s.id === sel) ?? list[0];
  const note = cur ? INCLUSION_NOTES[cur.inclusionType] : undefined;

  return (
    <>
      <PageHeader title="Siswa Inklusi" description="Catatan asesmen dan program pembelajaran individual (PPI)." />
      <Notice tone="amber">
        <span className="flex items-center gap-2"><Lock className="h-4 w-4 shrink-0" />Data rahasia — hanya dapat diakses Admin dan Guru BK/GPK (dibatasi Row Level Security). Data pada halaman ini adalah contoh fiktif.</span>
      </Notice>
      {saved && <Notice tone="emerald">Catatan tersimpan (mode demo).</Notice>}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Daftar Siswa Inklusi</CardTitle><CardDescription>{list.length} siswa</CardDescription></CardHeader>
          <div className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto border-t border-slate-100">
            {list.map((s) => (
              <button key={s.id} onClick={() => { setSel(s.id); setSaved(false); }}
                className={cn("flex w-full items-center justify-between px-5 py-3 text-left transition hover:bg-slate-50", sel === s.id && "bg-emerald-50/60")}>
                <span><span className="block text-sm font-medium text-slate-900">{s.name}</span><span className="text-xs text-slate-400">{s.className} · {s.nisn}</span></span>
                <Badge tone="violet">{s.inclusionType}</Badge>
              </button>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-3">
          {cur && note ? (
            <>
              <CardHeader><CardTitle>{cur.name}</CardTitle><CardDescription>Kelas {cur.className} · {cur.inclusionType}</CardDescription></CardHeader>
              <CardContent>
                <form key={cur.id} className="space-y-3" onSubmit={(e) => { e.preventDefault(); setSaved(true); }}>
                  <div><Label>Ringkasan diagnosis / asesmen</Label><Textarea rows={3} defaultValue={note.diagnosis} /></div>
                  <div><Label>Akomodasi pembelajaran (PPI)</Label><Textarea rows={3} defaultValue={note.ppi} /></div>
                  <div><Label>Dokumen asesmen (PDF) — folder Drive khusus</Label><FileUpload category="asesmen_inklusi" label="Unggah asesmen" /></div>
                  <Button type="submit"><Save className="h-4 w-4" />Simpan</Button>
                </form>
              </CardContent>
            </>
          ) : <p className="p-8 text-center text-sm text-slate-400">Pilih siswa.</p>}
        </Card>
      </div>
    </>
  );
}
