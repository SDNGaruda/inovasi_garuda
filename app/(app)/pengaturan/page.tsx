"use client";

import { useEffect, useState } from "react";
import { Building2, Link2, Loader2, Save, Scale } from "lucide-react";
import { PageHeader, Notice } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ImportStudents } from "@/components/settings/import-students";
import { Assignments } from "@/components/settings/assignments";
import { UserManagement } from "@/components/settings/user-management";
import { DEFAULT_SETTINGS, getSettings, saveSettings, validateHttpsUrl } from "@/lib/settings";
import { isDemoMode } from "@/lib/supabase/client";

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

  async function save(group: string, keys: string[], validate?: () => string | null, okText = "Pengaturan tersimpan.") {
    const err = validate?.();
    if (err) { setMsg({ tone: "red", text: err }); return; }
    setBusy(group);
    const res = await saveSettings(Object.fromEntries(keys.map((k) => [k, v[k]])));
    setBusy(null);
    setMsg(res.ok ? { tone: "emerald", text: okText } : { tone: "red", text: res.error ?? "Gagal menyimpan." });
  }

  const Spin = ({ id }: { id: string }) => (busy === id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />);

  return (
    <>
      <PageHeader title="Pengaturan & Manajemen User" description="Khusus Admin. Perubahan berlaku langsung tanpa mengubah kode program." />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Identitas sekolah */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Building2 className="h-4 w-4 text-emerald-600" />Identitas Sekolah</CardTitle>
            <CardDescription>Nama tampil di sidebar (muncul setelah halaman dimuat ulang). Semester aktif dipakai di Daftar Nilai.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-[1fr_220px_auto] sm:items-end">
              <div><Label htmlFor="sn">Nama sekolah</Label><Input id="sn" value={v.school_name} onChange={(e) => set("school_name", e.target.value)} /></div>
              <div><Label htmlFor="sem">Semester aktif</Label><Input id="sem" placeholder="2026/2027-Ganjil" value={v.current_semester} onChange={(e) => set("current_semester", e.target.value)} /></div>
              <Button disabled={busy === "id"} onClick={() => save("id", ["school_name", "current_semester"],
                () => (!v.school_name.trim() || !v.current_semester.trim() ? "Nama sekolah dan semester tidak boleh kosong." : null))}>
                <Spin id="id" />Simpan
              </Button>
            </div>
          </CardContent>
        </Card>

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
                setV((p) => ({ ...p, teacher_attendance_url: clean }));
                saveSettings({ teacher_attendance_url: clean }).then((r) => setMsg(r.ok ? { tone: "emerald", text: "URL presensi tersimpan." } : { tone: "red", text: r.error ?? "Gagal menyimpan." }));
              }}>
                <Spin id="url" />Simpan URL
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Bobot indeks */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Scale className="h-4 w-4 text-emerald-600" />Bobot Indeks Prestasi</CardTitle>
            <CardDescription>Total harus 100%. Saat ini: <b className={idxSum === 100 ? "text-emerald-600" : "text-amber-600"}>{idxSum}%</b></CardDescription>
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
              <Spin id="idx" />Simpan bobot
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
              <Spin id="grade" />Simpan bobot
            </Button>
            {!isDemoMode && <p className="mt-2 text-xs text-slate-400">Bobot baru berlaku untuk nilai yang disimpan sesudahnya. Untuk menghitung ulang nilai lama, jalankan <code>select recalculate_all_grades();</code> di SQL Editor.</p>}
          </CardContent>
        </Card>

        <ImportStudents />
        <Assignments />
        <UserManagement />
      </div>
    </>
  );
}
