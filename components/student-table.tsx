"use client";

import { useMemo, useState } from "react";
import { ArrowDownUp, ChevronLeft, ChevronRight, Download, Printer, Search } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/skeleton";
import { type Student, type Weights, performanceIndex } from "@/lib/dummy-data";

const PAGE = 10;

const indexTone = (v: number) => (v >= 85 ? "bg-emerald-500" : v >= 75 ? "bg-sky-500" : v >= 65 ? "bg-amber-500" : "bg-red-500");
const pointTone = (p: number) => (p >= 20 ? "red" : p >= 10 ? "amber" : p > 0 ? "slate" : "emerald");

export function StudentTable({ students, weights, classNames }: { students: Student[]; weights: Weights; classNames: string[] }) {
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("");
  const [page, setPage] = useState(1);
  const [desc, setDesc] = useState(true);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return students
      .filter((s) => (!cls || s.className === cls) && (!term || s.name.toLowerCase().includes(term) || s.nisn.includes(term)))
      .map((s) => ({ s, idx: performanceIndex(s, weights) }))
      .sort((a, b) => (desc ? b.idx - a.idx : a.idx - b.idx));
  }, [students, q, cls, desc, weights]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const cur = Math.min(page, pages);
  const view = rows.slice((cur - 1) * PAGE, cur * PAGE);

  function exportCsv() {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const head = ["NISN", "Nama", "Kelas", "Status Inklusi", "Ekskul", "Poin Pelanggaran", "Indeks Prestasi (%)"];
    const lines = rows.map(({ s, idx }) =>
      [s.nisn, s.name, s.className, s.inclusionType, s.ekskul.join("; "), s.violationPoints, idx].map(esc).join(","));
    const blob = new Blob(["﻿" + [head.map(esc).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `capaian-siswa-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>Daftar Capaian Siswa</CardTitle>
            <CardDescription>{rows.length} siswa ditampilkan</CardDescription>
          </div>
          <div className="print-hide flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input className="w-full pl-9 sm:w-56" placeholder="Cari nama / NISN…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            </div>
            <Select className="w-40" value={cls} onChange={(e) => { setCls(e.target.value); setPage(1); }} aria-label="Filter kelas">
              <option value="">Semua kelas</option>
              {classNames.map((c) => <option key={c}>{c}</option>)}
            </Select>
            <Button variant="outline" size="sm" onClick={exportCsv}><Download className="h-4 w-4" />CSV</Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" />PDF</Button>
          </div>
        </div>
      </CardHeader>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-y border-slate-100 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Siswa</th>
              <th className="px-3 py-2.5">Kelas</th>
              <th className="px-3 py-2.5">Inklusi</th>
              <th className="px-3 py-2.5">Ekskul</th>
              <th className="px-3 py-2.5">Poin Pelanggaran</th>
              <th className="px-5 py-2.5">
                <button className="inline-flex items-center gap-1 hover:text-slate-800" onClick={() => setDesc((d) => !d)}>
                  Indeks Prestasi <ArrowDownUp className="h-3 w-3" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {view.map(({ s, idx }) => (
              <tr key={s.id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3">
                  <p className="font-medium text-slate-900">{s.name}</p>
                  <p className="text-xs text-slate-400">{s.nisn}</p>
                </td>
                <td className="px-3 py-3 text-slate-600">{s.className}</td>
                <td className="px-3 py-3">
                  {s.isInclusion ? <Badge tone="violet">{s.inclusionType}</Badge> : <Badge>Reguler</Badge>}
                </td>
                <td className="px-3 py-3">
                  {s.ekskul.length ? (
                    <div className="flex flex-wrap gap-1">{s.ekskul.map((e) => <Badge key={e} tone="sky">{e}</Badge>)}</div>
                  ) : <span className="text-xs text-slate-400">—</span>}
                </td>
                <td className="px-3 py-3"><Badge tone={pointTone(s.violationPoints)}>{s.violationPoints} poin</Badge></td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="w-12 text-right font-semibold tabular-nums text-slate-900">{idx.toFixed(1)}%</span>
                    <ProgressBar value={idx} className="w-24" barClass={indexTone(idx)} />
                  </div>
                </td>
              </tr>
            ))}
            {view.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-slate-400">Tidak ada siswa yang cocok.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="print-hide flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
        <span>Halaman {cur} dari {pages}</span>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" className="h-8 w-8" disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label="Sebelumnya"><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="outline" size="icon" className="h-8 w-8" disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label="Berikutnya"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>
    </Card>
  );
}
