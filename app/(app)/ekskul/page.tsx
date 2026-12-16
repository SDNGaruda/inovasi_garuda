"use client";

import { Clock, UserRound, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/skeleton";
import { EKSKUL } from "@/lib/dummy-data";

const BAR = { emerald: "bg-emerald-500", sky: "bg-sky-500", amber: "bg-amber-500", violet: "bg-violet-500" } as const;

export default function EkskulPage() {
  return (
    <>
      <PageHeader title="Kegiatan Ekskul" description="Jadwal, anggota, dan tingkat keaktifan tiap ekstrakurikuler." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {EKSKUL.map((e) => (
          <Card key={e.id} className="p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">{e.name}</h3>
              <Badge tone={e.rate >= 85 ? "emerald" : "amber"}>{e.rate}% aktif</Badge>
            </div>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-500">
              <li className="flex items-center gap-2"><UserRound className="h-4 w-4 text-slate-400" />{e.mentor}</li>
              <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-slate-400" />{e.schedule}</li>
              <li className="flex items-center gap-2"><Users className="h-4 w-4 text-slate-400" />{e.members} anggota</li>
            </ul>
            <ProgressBar className="mt-4" value={e.rate} barClass={BAR[e.color]} />
          </Card>
        ))}
      </div>
    </>
  );
}
