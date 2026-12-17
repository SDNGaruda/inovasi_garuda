"use client";

import { useState } from "react";
import { BookUser, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Notice } from "@/components/page-header";
import { ErrorNote } from "@/components/state-views";
import { addTeaching, fetchAssignments, fetchPeople, removeTeaching, setHomeroom } from "@/lib/data";
import { useAsync } from "@/lib/use-async";
import { isDemoMode } from "@/lib/supabase/client";

/** Penugasan guru: wali kelas + guru mapel. Menentukan kelas mana yang boleh diisi absensi/nilainya oleh guru. */
export function Assignments() {
  const data = useAsync(fetchAssignments);
  const teachers = useAsync(() => fetchPeople(["guru", "admin"]));
  const [t, setT] = useState("");
  const [c, setC] = useState("");
  const [subject, setSubject] = useState("");
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);

  const classes = data.data?.classes ?? [];
  const teaching = data.data?.teaching ?? [];

  async function act(p: Promise<{ ok: boolean; error?: string }>, okText: string) {
    const r = await p;
    setMsg(r.ok ? { tone: "emerald", text: okText } : { tone: "red", text: r.error ?? "Gagal." });
    if (r.ok) data.reload();
    return r.ok;
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><BookUser className="h-4 w-4 text-emerald-600" />Penugasan Guru</CardTitle>
        <CardDescription>Guru hanya bisa mengisi absensi dan nilai di kelas tempat ia menjadi wali kelas atau guru mapel.</CardDescription>
      </CardHeader>
      <CardContent>
        {isDemoMode && <Notice tone="amber">Mode demo: bagian ini aktif setelah terhubung ke Supabase.</Notice>}
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <ErrorNote error={data.error ?? teachers.error} />

        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Wali kelas</h4>
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {classes.map((k) => (
                <div key={k.id} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 text-sm font-medium text-slate-700">{k.name}</span>
                  <Select className="h-8 text-xs" value={k.homeroomId ?? ""} onChange={(e) => act(setHomeroom(k.id, e.target.value || null), `Wali kelas ${k.name} diperbarui.`)}>
                    <option value="">— belum ada —</option>
                    {(teachers.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </Select>
                </div>
              ))}
              {!classes.length && <p className="text-xs text-slate-400">Belum ada kelas. Impor data siswa terlebih dahulu.</p>}
            </div>
          </div>

          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Guru mata pelajaran</h4>
            <form className="grid grid-cols-2 gap-2" onSubmit={async (e) => { e.preventDefault(); if (await act(addTeaching(t, c, subject), "Penugasan ditambahkan.")) setSubject(""); }}>
              <div><Label>Guru</Label><Select required value={t} onChange={(e) => setT(e.target.value)}><option value="">Pilih…</option>{(teachers.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
              <div><Label>Kelas</Label><Select required value={c} onChange={(e) => setC(e.target.value)}><option value="">Pilih…</option>{classes.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</Select></div>
              <div className="col-span-2 flex gap-2"><Input required placeholder="Mata pelajaran" value={subject} onChange={(e) => setSubject(e.target.value)} /><Button type="submit">Tambah</Button></div>
            </form>
            <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto">
              {teaching.map((x) => (
                <li key={x.id} className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="min-w-0 flex-1 truncate"><b className="text-slate-800">{x.teacher}</b> · {x.cls} · {x.subject}</span>
                  <button onClick={() => act(removeTeaching(x.id), "Penugasan dihapus.")} className="text-slate-300 hover:text-red-500" aria-label="Hapus penugasan"><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}
              {!teaching.length && <li className="text-xs text-slate-400">Belum ada penugasan guru mapel.</li>}
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
