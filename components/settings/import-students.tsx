"use client";

import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/page-header";
import { cellToString, parseStudentsCsv, parseStudentsTable, type StudentCsvRow, type StudentParseResult } from "@/lib/csv";
import { importStudents } from "@/lib/data";
import { isDemoMode } from "@/lib/supabase/client";

const dlBtn = "inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50";

/** Baca file .csv atau .xlsx menjadi hasil validasi yang sama. */
async function readFile(f: File): Promise<StudentParseResult> {
  const name = f.name.toLowerCase();
  if (name.endsWith(".xls")) {
    return { rows: [], hasInclusion: false, warnings: [], errors: ["Format .xls (Excel lama) tidak didukung. Buka di Excel, pilih Save As → Excel Workbook (.xlsx), lalu unggah ulang."] };
  }
  if (name.endsWith(".xlsx")) {
    try {
      const { readSheet } = await import("read-excel-file/universal-single-thread");
      const data = await readSheet(f);
      return parseStudentsTable(data.map((row: unknown[]) => row.map(cellToString)));
    } catch {
      return { rows: [], hasInclusion: false, warnings: [], errors: ["File Excel tidak bisa dibaca. Pastikan file .xlsx tidak rusak dan tidak diberi kata sandi."] };
    }
  }
  if (name.endsWith(".csv") || f.type === "text/csv") return parseStudentsCsv(await f.text());
  return { rows: [], hasInclusion: false, warnings: [], errors: ["Format file tidak dikenali. Gunakan .csv atau .xlsx."] };
}

export function ImportStudents() {
  const ref = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<StudentCsvRow[]>([]);
  const [hasInclusion, setHasInclusion] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setMsg(null); setRows([]); setErrors([]); setWarnings([]);
    if (f.size > 2 * 1024 * 1024) { setErrors(["File terlalu besar (maksimal 2 MB)."]); return; }
    setFileName(f.name);
    const parsed = await readFile(f);
    setRows(parsed.rows); setHasInclusion(parsed.hasInclusion); setErrors(parsed.errors); setWarnings(parsed.warnings);
  }

  async function run() {
    setBusy(true); setMsg(null); setProgress(0);
    const r = await importStudents(rows, hasInclusion, setProgress);
    setBusy(false);
    if (r.ok) {
      setMsg({ tone: "emerald", text: `${r.created} siswa diproses${r.classesAdded ? `, ${r.classesAdded} kelas baru dibuat` : ""}.${isDemoMode ? " (mode demo: tidak disimpan)" : ""}` });
      setRows([]); setFileName(""); setWarnings([]);
    } else setMsg({ tone: "red", text: r.error ?? "Impor gagal." });
  }

  const classCount = new Set(rows.map((r) => r.class_name)).size;

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><FileSpreadsheet className="h-4 w-4 text-brand-600" />Impor Data Siswa (CSV / Excel)</CardTitle>
        <CardDescription>
          Kelas dibuat otomatis. NISN yang sudah ada akan diperbarui (nama, kelas, kontak), bukan digandakan.
          Kolom: <code>nisn, nama, kelas, jk, kontak_ortu</code> dan opsional <code>inklusi</code> (mis. ADHD; kosong = reguler).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div className="flex flex-wrap items-center gap-2">
          <a href="/templates/siswa-contoh.xlsx" download className={dlBtn}><Download className="h-4 w-4" />Template Excel</a>
          <a href="/templates/siswa-contoh.csv" download className={dlBtn}><Download className="h-4 w-4" />Template CSV</a>
          <input ref={ref} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={onPick} />
          <Button variant="outline" onClick={() => ref.current?.click()}><Upload className="h-4 w-4" />Pilih file CSV / Excel</Button>
          {fileName && <span className="text-xs text-slate-500">{fileName}</span>}
        </div>
        <p className="mt-2 text-xs text-slate-400">Excel: gunakan file .xlsx dan data di sheet pertama. Template Excel sudah berformat Teks pada kolom NISN agar angka 0 di depan tidak hilang. Untuk CSV, simpan sebagai “CSV UTF-8”.</p>

        {errors.length > 0 && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <p className="mb-1 font-medium">{errors.length} masalah ditemukan{rows.length ? " (baris ini dilewati)" : ""}:</p>
            <ul className="list-inside list-disc space-y-0.5">{errors.slice(0, 8).map((e) => <li key={e}>{e}</li>)}</ul>
            {errors.length > 8 && <p className="mt-1">…dan {errors.length - 8} lainnya.</p>}
          </div>
        )}
        {warnings.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <ul className="list-inside list-disc space-y-0.5">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </div>
        )}

        {rows.length > 0 && (
          <div className="mt-3">
            <p className="mb-2 text-sm text-slate-700"><b>{rows.length}</b> siswa siap diimpor ke <b>{classCount}</b> kelas.</p>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[480px] text-xs">
                <thead><tr className="bg-slate-50 text-left text-slate-500"><th className="px-3 py-2">NISN</th><th className="px-3">Nama</th><th className="px-3">Kelas</th><th className="px-3">JK</th>{hasInclusion && <th className="px-3">Inklusi</th>}</tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, 5).map((r) => (
                    <tr key={r.nisn}><td className="px-3 py-1.5">{r.nisn}</td><td className="px-3">{r.full_name}</td><td className="px-3">{r.class_name}</td><td className="px-3">{r.gender}</td>{hasInclusion && <td className="px-3">{r.inclusion || "—"}</td>}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 5 && <p className="mt-1 text-xs text-slate-400">Menampilkan 5 dari {rows.length} baris.</p>}
            <Button className="mt-3" onClick={run} disabled={busy}>
              {busy ? <><Loader2 className="h-4 w-4 animate-spin" />{progress}/{rows.length}</> : `Impor ${rows.length} siswa`}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
