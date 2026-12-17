"use client";

import { useState } from "react";
import { ChevronDown, Clock, Loader2, Plus, Trash2, UserRound, Users } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/skeleton";
import { EmptyState, ErrorNote, LoadingBlocks } from "@/components/state-views";
import { useRole } from "@/components/role-provider";
import {
  addEkskul, addMember, fetchEkskul, fetchMembers, fetchPeople, fetchStudents, removeMember, setMemberRate,
  type EkskulRow,
} from "@/lib/data";
import { useAsync } from "@/lib/use-async";
import { isDemoMode } from "@/lib/supabase/client";

export default function EkskulPage() {
  const { user } = useRole();
  const isAdmin = user?.role === "admin";
  const ekskul = useAsync(fetchEkskul);
  const mentors = useAsync(() => (isAdmin ? fetchPeople(["pembina_ekskul", "guru", "admin"]) : Promise.resolve([])), [isAdmin]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", schedule: "", mentor_id: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const r = await addEkskul({ name: form.name.trim(), schedule: form.schedule, mentor_id: form.mentor_id || null });
    setBusy(false);
    setMsg(r.ok ? { tone: "emerald", text: "Ekskul ditambahkan." } : { tone: "red", text: r.error ?? "Gagal." });
    if (r.ok) { setOpen(false); setForm({ name: "", schedule: "", mentor_id: "" }); ekskul.reload(); }
  }

  const list = ekskul.data ?? [];
  return (
    <>
      <PageHeader
        title="Kegiatan Ekskul"
        description="Jadwal, anggota, dan tingkat keaktifan tiap ekstrakurikuler."
        actions={isAdmin && !isDemoMode && <Button onClick={() => setOpen((o) => !o)}><Plus className="h-4 w-4" />Tambah Ekskul</Button>}
      />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <ErrorNote error={ekskul.error} />

      {open && (
        <Card className="mb-4 p-5">
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
            <div><Label>Nama ekskul</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>Jadwal</Label><Input placeholder="Jumat, 14.00–16.00" value={form.schedule} onChange={(e) => setForm({ ...form, schedule: e.target.value })} /></div>
            <div><Label>Pembina</Label>
              <Select value={form.mentor_id} onChange={(e) => setForm({ ...form, mentor_id: e.target.value })}>
                <option value="">— belum ditentukan —</option>
                {(mentors.data ?? []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select></div>
            <div className="flex gap-2 sm:col-span-3"><Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Simpan</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Batal</Button></div>
          </form>
        </Card>
      )}

      {ekskul.loading ? <LoadingBlocks /> : list.length === 0 ? (
        <EmptyState title="Belum ada ekskul" hint={isAdmin ? "Klik “Tambah Ekskul” untuk membuat yang pertama." : "Admin belum menambahkan ekskul."} />
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {list.map((e) => (
            <EkskulCard key={e.id} e={e} canManage={!isDemoMode && (isAdmin || (user?.role === "pembina_ekskul" && e.mentorId === user.id))} onChanged={ekskul.reload} />
          ))}
        </div>
      )}
    </>
  );
}

function EkskulCard({ e, canManage, onChanged }: { e: EkskulRow; canManage: boolean; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-900">{e.name}</h3>
        <Badge tone={e.rate >= 85 ? "emerald" : e.rate > 0 ? "amber" : "slate"}>{e.rate}% aktif</Badge>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm text-slate-500">
        <li className="flex items-center gap-2"><UserRound className="h-4 w-4 text-slate-400" />{e.mentor ?? "Belum ada pembina"}</li>
        <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-slate-400" />{e.schedule ?? "—"}</li>
        <li className="flex items-center gap-2"><Users className="h-4 w-4 text-slate-400" />{e.members} anggota</li>
      </ul>
      <ProgressBar className="mt-4" value={e.rate} barClass="bg-emerald-500" />
      {canManage && (
        <>
          <button onClick={() => setOpen((o) => !o)} className="mt-3 flex w-full items-center justify-between text-xs font-medium text-emerald-600 hover:text-emerald-700">
            Kelola anggota <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
          </button>
          {open && <Members ekskulId={e.id} onChanged={onChanged} />}
        </>
      )}
    </Card>
  );
}

function Members({ ekskulId, onChanged }: { ekskulId: string; onChanged: () => void }) {
  const members = useAsync(() => fetchMembers(ekskulId), [ekskulId]);
  const students = useAsync(fetchStudents);
  const [pick, setPick] = useState("");
  const [err, setErr] = useState("");

  const taken = new Set((members.data ?? []).map((m) => m.studentId));
  const options = (students.data ?? []).filter((s) => !taken.has(s.id));

  async function act(p: Promise<{ ok: boolean; error?: string }>) {
    const r = await p;
    setErr(r.ok ? "" : r.error ?? "Gagal");
    if (r.ok) { members.reload(); onChanged(); }
  }

  return (
    <div className="mt-2 space-y-2 border-t border-slate-100 pt-3">
      {err && <p className="text-xs text-red-600">{err}</p>}
      <div className="flex gap-1.5">
        <Select className="h-8 flex-1 text-xs" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Tambah anggota">
          <option value="">+ Tambah siswa…</option>
          {options.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.className})</option>)}
        </Select>
        <Button size="sm" disabled={!pick} onClick={() => { act(addMember(ekskulId, pick)); setPick(""); }}>Tambah</Button>
      </div>
      {members.loading && <p className="text-xs text-slate-400">Memuat…</p>}
      <ul className="max-h-64 space-y-1.5 overflow-y-auto">
        {(members.data ?? []).map((m) => (
          <li key={m.id} className="flex items-center gap-2 text-xs">
            <span className="min-w-0 flex-1 truncate text-slate-700">{m.name} <span className="text-slate-400">· {m.className}</span></span>
            <Input type="number" min={0} max={100} defaultValue={m.rate} className="h-7 w-16 px-2 text-center text-xs" aria-label={`Keaktifan ${m.name} (%)`}
              onBlur={(ev) => { const v = Number(ev.target.value); if (v !== m.rate) act(setMemberRate(m.id, v)); }} />
            <span className="text-slate-400">%</span>
            <button onClick={() => act(removeMember(m.id))} className="text-slate-300 hover:text-red-500" aria-label={`Keluarkan ${m.name}`}><Trash2 className="h-3.5 w-3.5" /></button>
          </li>
        ))}
        {!members.loading && !(members.data ?? []).length && <li className="text-xs text-slate-400">Belum ada anggota.</li>}
      </ul>
    </div>
  );
}
