"use client";

import { useState } from "react";
import { CalendarDays, FileText, Loader2, Plus, Trash2 } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/skeleton";
import { FileUpload } from "@/components/file-upload";
import { EmptyState, ErrorNote, LoadingBlocks } from "@/components/state-views";
import { useRole } from "@/components/role-provider";
import { addProgram, deleteProgram, fetchPrograms, programProgress, updateProgram, type ProgramStatus } from "@/lib/data";
import { useAsync } from "@/lib/use-async";
import { isDemoMode } from "@/lib/supabase/client";

const TONE = { Direncanakan: "slate", Berjalan: "sky", Selesai: "emerald" } as const;
const BAR = { Direncanakan: "bg-slate-300", Berjalan: "bg-sky-500", Selesai: "bg-emerald-500" } as const;
const STATUSES: ProgramStatus[] = ["Direncanakan", "Berjalan", "Selesai"];
const fmt = (d: string | null) => (d ? new Date(d + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "—");

export default function ProgramPage() {
  const { user } = useRole();
  const isAdmin = user?.role === "admin";
  const programs = useAsync(fetchPrograms);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);
  const [form, setForm] = useState({ title: "", description: "", start: "", end: "", status: "Direncanakan" as ProgramStatus });

  async function run(p: Promise<{ ok: boolean; error?: string }>, okText: string) {
    const r = await p;
    setMsg(r.ok ? { tone: "emerald", text: okText + (isDemoMode ? " (mode demo: tidak disimpan)" : "") } : { tone: "red", text: r.error ?? "Gagal." });
    if (r.ok) programs.reload();
    return r.ok;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.start && form.end && form.end < form.start) { setMsg({ tone: "red", text: "Tanggal selesai tidak boleh sebelum tanggal mulai." }); return; }
    setBusy(true);
    const ok = await run(addProgram(form), "Program ditambahkan.");
    setBusy(false);
    if (ok) { setOpen(false); setForm({ title: "", description: "", start: "", end: "", status: "Direncanakan" }); }
  }

  const list = programs.data ?? [];
  return (
    <>
      <PageHeader
        title="Program Sekolah"
        description="Pantau perencanaan, progres, dan dokumen proposal/LPJ tiap program."
        actions={isAdmin && <Button onClick={() => setOpen((o) => !o)}><Plus className="h-4 w-4" />Tambah Program</Button>}
      />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <ErrorNote error={programs.error} />

      {open && (
        <Card className="mb-4 p-5">
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label>Nama program</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Deskripsi</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div><Label>Mulai</Label><Input type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></div>
            <div><Label>Selesai</Label><Input type="date" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></div>
            <div><Label>Status</Label><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ProgramStatus })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</Select></div>
            <div className="flex items-end gap-2"><Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Simpan</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Batal</Button></div>
          </form>
        </Card>
      )}

      {programs.loading ? <LoadingBlocks /> : list.length === 0 ? (
        <EmptyState title="Belum ada program" hint={isAdmin ? "Klik “Tambah Program” untuk membuat yang pertama." : "Admin belum menambahkan program sekolah."} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <Card key={p.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">{p.title}</h3>
                <Badge tone={TONE[p.status]}>{p.status}</Badge>
              </div>
              <p className="mt-2 flex-1 text-sm text-slate-500">{p.description}</p>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><CalendarDays className="h-3.5 w-3.5" />{fmt(p.start)} – {fmt(p.end)}</p>
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-xs text-slate-500"><span>Progres</span><span className="font-medium text-slate-700">{programProgress(p)}%</span></div>
                <ProgressBar value={programProgress(p)} barClass={BAR[p.status]} />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                {p.file && !isDemoMode ? (
                  <a href={`/api/gdrive-file/${encodeURIComponent(p.file)}?cat=proposal_program`} target="_blank" rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <FileText className="h-4 w-4" />Proposal / LPJ
                  </a>
                ) : <Button variant="outline" size="sm" disabled><FileText className="h-4 w-4" />Belum ada dokumen</Button>}
                {isAdmin && (
                  <>
                    <FileUpload category="proposal_program" label={p.file ? "Ganti" : "Unggah"} onUploaded={(r) => run(updateProgram(p.id, { gdrive_proposal_url: r.fileId }), "Dokumen tersimpan.")} />
                    <Select className="h-8 w-36 text-xs" value={p.status} aria-label="Ubah status" onChange={(e) => run(updateProgram(p.id, { status: e.target.value as ProgramStatus }), "Status diperbarui.")}>
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </Select>
                    <Button variant="ghost" size="icon" className="ml-auto h-8 w-8 text-slate-400 hover:text-red-600" aria-label="Hapus program"
                      onClick={() => { if (confirm(`Hapus program “${p.title}”?`)) run(deleteProgram(p.id), "Program dihapus."); }}><Trash2 className="h-4 w-4" /></Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
