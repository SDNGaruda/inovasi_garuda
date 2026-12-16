"use client";

import { CalendarDays, FileText } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/skeleton";
import { FileUpload } from "@/components/file-upload";
import { useRole } from "@/components/role-provider";
import { PROGRAMS } from "@/lib/dummy-data";

const TONE = { Direncanakan: "slate", Berjalan: "sky", Selesai: "emerald" } as const;
const BAR = { Direncanakan: "bg-slate-300", Berjalan: "bg-sky-500", Selesai: "bg-emerald-500" } as const;
const fmt = (d: string) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export default function ProgramPage() {
  const { user } = useRole();
  const canUpload = user?.role === "admin" || user?.role === "guru";
  return (
    <>
      <PageHeader title="Program Sekolah" description="Pantau perencanaan, progres, dan dokumen proposal/LPJ tiap program." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {PROGRAMS.map((p) => (
          <Card key={p.id} className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">{p.title}</h3>
              <Badge tone={TONE[p.status]}>{p.status}</Badge>
            </div>
            <p className="mt-2 flex-1 text-sm text-slate-500">{p.description}</p>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><CalendarDays className="h-3.5 w-3.5" />{fmt(p.start)} – {fmt(p.end)}</p>
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs text-slate-500"><span>Progres</span><span className="font-medium text-slate-700">{p.progress}%</span></div>
              <ProgressBar value={p.progress} barClass={BAR[p.status]} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <Button variant="outline" size="sm" disabled title="Tersedia setelah file diunggah ke Google Drive (mode demo)">
                <FileText className="h-4 w-4" />Proposal / LPJ
              </Button>
              {canUpload && <FileUpload category="proposal_program" label="Unggah" />}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
