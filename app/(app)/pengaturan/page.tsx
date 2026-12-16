"use client";

import { useEffect, useState } from "react";
import { Link2, Loader2, Save, Scale, Users } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { DEFAULT_SETTINGS, getSettings, saveSettings, validateHttpsUrl } from "@/lib/settings";
import { createClient, isDemoMode } from "@/lib/supabase/client";
import { DEMO_USERS } from "@/lib/dummy-data";
import { ROLE_LABEL, type Role } from "@/lib/roles";

type Msg = { tone: "emerald" | "red"; text: string } | null;
const WEIGHT_FIELDS = [
  ["weight_academic", "Akademik"], ["weight_attendance", "Kehadiran"],
  ["weight_extracurricular", "Ekskul"], ["weight_discipline", "Kedisiplinan"],
] as const;
const GRADE_FIELDS = [["grade_weight_task", "Tugas"], ["grade_weight_midterm", "UTS"], ["grade_weight_final", "UAS"]] as const;

export default function PengaturanPage() {
  const [v, setV] = useState<Record<string, string>>(DEFAULT_SETTINGS);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { getSettings().then(setV).catch(() => {}); }, []);
  const set = (k: string, val: string) => { setMsg(null); setV((p) => ({ ...p, [k]: val })); };

  const sum = (keys: readonly (readonly [string, string])[]) => keys.reduce((a, [k]) => a + (Number(v[k]) || 0), 0);
  const idxSum = sum(WEIGHT_FIELDS);
  const gradeSum = sum(GRADE_FIELDS);

  async function save(group: string, keys: string[], validate?: () => string | null) {
    const err = validate?.();
    if (err) { setMsg({ tone: "red", text: err }); return; }
    setBusy(group);
    const res = await saveSettings(Object.fromEntries(keys.map((k) => [k, v[k]])));
    setBusy(null);
    setMsg(res.ok ? { tone: "emerald", text: "Pengaturan tersimpan." } : { tone: "red", text: res.error ?? "Gagal menyimpan." });
  }

  return (
    <>
      <PageHeader title="Pengaturan & Manajemen User" description="Khusus Admin. Perubahan berlaku langsung tanpa mengubah kode program." />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* URL presensi guru */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Link2 className="h-4 w-4 text-emerald-600" />Sistem Presensi Guru</CardTitle>
            <CardDescription>Alamat yang ditampilkan di menu Presensi Guru (iframe). Harus diawali https://.</CardDescription>
          </CardHeader>
          <CardContent>
            <Label htmlFor="url">Link URL Sistem Presensi Guru</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input id="url" type="url" inputMode="url" placeholder="https://presensi-sekolah.vercel.app"
                value={v.teacher_attendance_url} onChange={(e) => set("teacher_attendance_url", e.target.value)} />
              <Button disabled={busy === "url"} onClick={() => {
                const clean = validateHttpsUrl(v.teacher_attendance_url);
                if (!clean) { setMsg({ tone: "red", text: "URL tidak valid. Gunakan alamat lengkap berawalan https://" }); return; }
                set("teacher_attendance_url", clean);
                save("url", ["teacher_attendance_url"]);
              }}>
                {busy === "url" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Simpan URL
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Bobot indeks */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Scale className="h-4 w-4 text-emerald-600" />Bobot Indeks Prestasi</CardTitle>
            <CardDescription>Total disarankan 100%. Saat ini: <b className={idxSum === 100 ? "text-emerald-600" : "text-amber-600"}>{idxSum}%</b></CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {WEIGHT_FIELDS.map(([k, label]) => (
                <div key={k}><Label htmlFor={k}>{label} (%)</Label>
                  <Input id={k} type="number" min={0} max={100} value={v[k]} onChange={(e) => set(k, e.target.value)} /></div>
              ))}
            </div>
            <Button className="mt-4" disabled={busy === "idx"} onClick={() => save("idx", WEIGHT_FIELDS.map(([k]) => k),
              () => (idxSum !== 100 ? "Total bobot Indeks Prestasi harus 100%." : null))}>
              {busy === "idx" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Simpan bobot
            </Button>
          </CardContent>
        </Card>

        {/* Bobot nilai */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Scale className="h-4 w-4 text-emerald-600" />Bobot Nilai Akademik</CardTitle>
            <CardDescription>Rumus rata-rata nilai. Saat ini: <b className={gradeSum === 100 ? "text-emerald-600" : "text-amber-600"}>{gradeSum}%</b></CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              {GRADE_FIELDS.map(([k, label]) => (
                <div key={k}><Label htmlFor={k}>{label} (%)</Label>
                  <Input id={k} type="number" min={0} max={100} value={v[k]} onChange={(e) => set(k, e.target.value)} /></div>
              ))}
            </div>
            <Button className="mt-4" disabled={busy === "grade"} onClick={() => save("grade", GRADE_FIELDS.map(([k]) => k),
              () => (gradeSum !== 100 ? "Total bobot nilai harus 100%." : null))}>
              {busy === "grade" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Simpan bobot
            </Button>
            {!isDemoMode && <p className="mt-2 text-xs text-slate-400">Nilai lama dihitung ulang dengan menjalankan <code>select recalculate_all_grades()</code> di SQL Editor.</p>}
          </CardContent>
        </Card>

        <UserManagement />
      </div>
    </>
  );
}

type Row = { id: string; name: string; nip: string; role: Role };

function UserManagement() {
  const [rows, setRows] = useState<Row[]>(DEMO_USERS.map((u) => ({ id: u.id, name: u.name, nip: u.nip, role: u.role })));
  const [err, setErr] = useState("");

  useEffect(() => {
    if (isDemoMode) return;
    createClient().from("profiles").select("id, full_name, nip_nisn, role").order("full_name").then(({ data, error }) => {
      if (error) { setErr(error.message); return; }
      setRows((data ?? []).map((p) => ({ id: p.id, name: p.full_name, nip: p.nip_nisn ?? "—", role: p.role as Role })));
    });
  }, []);

  async function changeRole(id: string, role: Role) {
    setErr("");
    const prev = rows;
    setRows((r) => r.map((x) => (x.id === id ? { ...x, role } : x)));
    if (isDemoMode) return;
    const { error } = await createClient().from("profiles").update({ role }).eq("id", id);
    if (error) { setErr(error.message); setRows(prev); }
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Users className="h-4 w-4 text-emerald-600" />Manajemen User</CardTitle>
        <CardDescription>Atur role tiap pengguna. User baru otomatis berperan “Siswa / Orang Tua” sampai dinaikkan oleh admin.</CardDescription>
      </CardHeader>
      {err && <div className="px-5"><Notice tone="red">{err}</Notice></div>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead><tr className="border-y border-slate-100 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
            <th className="px-5 py-2.5">Nama</th><th className="px-3">NIP / NISN</th><th className="px-5">Role</th>
          </tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-5 py-2.5 font-medium text-slate-900">{r.name}</td>
                <td className="px-3 text-slate-500">{r.nip}</td>
                <td className="px-5 py-2">
                  <div className="flex items-center gap-2">
                    <Select className="h-8 w-56 text-xs" value={r.role} onChange={(e) => changeRole(r.id, e.target.value as Role)} aria-label={`Role ${r.name}`}>
                      {(Object.keys(ROLE_LABEL) as Role[]).map((k) => <option key={k} value={k}>{ROLE_LABEL[k]}</option>)}
                    </Select>
                    {r.role === "admin" && <Badge tone="emerald">Admin</Badge>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
