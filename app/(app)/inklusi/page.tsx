"use client";

import { useEffect, useState } from "react";
import { FileText, Loader2, Lock, Save } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { FileUpload } from "@/components/file-upload";
import { EmptyState, ErrorNote, LoadingBlocks } from "@/components/state-views";
import { fetchInclusion, saveInclusion, type InclusionStudent } from "@/lib/data";
import { useAsync } from "@/lib/use-async";
import { isDemoMode } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export default function InklusiPage() {
  const inc = useAsync(fetchInclusion);
  const list = inc.data ?? [];
  const [sel, setSel] = useState<string | undefined>();
  useEffect(() => { if (!sel && list.length) setSel(list[0].id); }, [list, sel]);
  const cur = list.find((s) => s.id === sel);

  return (
    <>
      <PageHeader title="Siswa Inklusi" description="Catatan asesmen dan program pembelajaran individual (PPI)." />
      <Notice tone="amber">
        <span className="flex items-center gap-2"><Lock className="h-4 w-4 shrink-0" />Data rahasia — hanya dapat diakses Admin dan Guru BK/GPK (dibatasi Row Level Security).{isDemoMode && " Data pada halaman ini adalah contoh fiktif."}</span>
      </Notice>
      <ErrorNote error={inc.error} />

      {inc.loading ? <LoadingBlocks /> : list.length === 0 ? (
        <EmptyState title="Belum ada siswa inklusi" hint="Tandai siswa sebagai inklusi lewat kolom “inklusi” pada impor CSV (Pengaturan), atau ubah kolom is_inclusion di Table Editor Supabase." />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Daftar Siswa Inklusi</CardTitle><CardDescription>{list.length} siswa</CardDescription></CardHeader>
            <div className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto border-t border-slate-100">
              {list.map((s) => (
                <button key={s.id} onClick={() => setSel(s.id)}
                  className={cn("flex w-full items-center justify-between px-5 py-3 text-left transition hover:bg-slate-50", sel === s.id && "bg-emerald-50/60")}>
                  <span><span className="block text-sm font-medium text-slate-900">{s.name}</span><span className="text-xs text-slate-400">{s.cls} · {s.nisn}</span></span>
                  <Badge tone="violet">{s.type}</Badge>
                </button>
              ))}
            </div>
          </Card>
          <Card className="lg:col-span-3">{cur ? <Editor key={cur.id} s={cur} onSaved={inc.reload} /> : <p className="p-8 text-center text-sm text-slate-400">Pilih siswa.</p>}</Card>
        </div>
      )}
    </>
  );
}

function Editor({ s, onSaved }: { s: InclusionStudent; onSaved: () => void }) {
  const [diagnosis, setDiagnosis] = useState(s.diagnosis);
  const [ppi, setPpi] = useState(s.ppi);
  const [file, setFile] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);
  const current = file ?? s.file;

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const r = await saveInclusion(s.id, { diagnosis, ppi, file });
    setBusy(false);
    setMsg(r.ok ? { tone: "emerald", text: "Catatan tersimpan" + (isDemoMode ? " (mode demo)." : ".") } : { tone: "red", text: r.error ?? "Gagal menyimpan." });
    if (r.ok) onSaved();
  }

  return (
    <>
      <CardHeader><CardTitle>{s.name}</CardTitle><CardDescription>Kelas {s.cls} · {s.type}</CardDescription></CardHeader>
      <CardContent>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <form className="space-y-3" onSubmit={submit}>
          <div><Label>Ringkasan diagnosis / asesmen</Label><Textarea rows={3} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} /></div>
          <div><Label>Akomodasi pembelajaran (PPI)</Label><Textarea rows={3} value={ppi} onChange={(e) => setPpi(e.target.value)} /></div>
          <div>
            <Label>Dokumen asesmen (PDF) — folder Drive khusus</Label>
            <div className="flex flex-wrap items-center gap-3">
              <FileUpload category="asesmen_inklusi" label={current ? "Ganti dokumen" : "Unggah asesmen"} onUploaded={(r) => setFile(r.fileId)} />
              {current && !isDemoMode && (
                <a href={`/api/gdrive-file/${encodeURIComponent(current)}?cat=asesmen_inklusi`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:underline">
                  <FileText className="h-4 w-4" />Buka dokumen
                </a>
              )}
            </div>
            {file && <p className="mt-1 text-xs text-slate-400">Klik Simpan agar dokumen baru tercatat.</p>}
          </div>
          <Button type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Simpan</Button>
        </form>
      </CardContent>
    </>
  );
}
