"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type Slice = { name: string; value: number; avg: number; color: string };

/** Donut: kontribusi tiap komponen (poin berbobot) terhadap Indeks Prestasi rata-rata sekolah. */
export function PerformanceDonut({ data, total }: { data: Slice[]; total: number }) {
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative h-52 w-52 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius={64} outerRadius={92} paddingAngle={3} stroke="none">
              {data.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Pie>
            <Tooltip
              formatter={(v: number, _n, p) => [`${v.toFixed(1)} poin (rata-rata ${(p.payload as Slice).avg.toFixed(1)}%)`, (p.payload as Slice).name]}
              contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold text-slate-900">{total.toFixed(1)}%</span>
          <span className="text-[11px] text-slate-500">Indeks Prestasi</span>
        </div>
      </div>
      <ul className="w-full space-y-3 text-sm">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
            <span className="text-slate-600">{d.name}</span>
            <span className="ml-auto font-medium text-slate-900">{d.avg.toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Warna per tingkat kelas (urutan palet mengikuti brief; berulang jika tingkat > 8).
const LEVEL_PALETTE = ["#0EA5E9", "#8B5CF6", "#10B981", "#F59E0B", "#EC4899", "#6366F1", "#14B8A6", "#F97316"];
const ROMAN = /^(?:I{1,3}|IV|VI{0,3}|IX|X{1,2}I{0,3})$/i;

/** Tingkat kelas dari nama: "1A" → "1", "VII-B" → "VII", "Kelas 3 Mawar" → "3". Tanpa angka/romawi di depan → nama itu sendiri. */
export function classLevel(name: string): string {
  const m = name.trim().replace(/^kelas\s+/i, "").match(/^(\d+|[IVX]+)(?![A-Za-z]{2,})/i);
  if (m && (/^\d+$/.test(m[1]) || ROMAN.test(m[1]))) return m[1].toUpperCase();
  return name.trim();
}

export function ClassBarChart({ data }: { data: { name: string; value: number }[] }) {
  // Tingkat unik sesuai urutan kemunculan (data sudah terurut), tiap tingkat mendapat satu warna.
  const levels = Array.from(new Set(data.map((d) => classLevel(d.name))));
  const colorOf = (name: string) => LEVEL_PALETTE[levels.indexOf(classLevel(name)) % LEVEL_PALETTE.length];
  const showLegend = levels.length > 1 && levels.length <= 8 && levels.length < data.length;
  const dense = data.length > 12;

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} interval={dense ? "preserveStartEnd" : 0}
            tick={{ fontSize: dense ? 10 : 11, fill: "#64748b" }} />
          <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
          <Tooltip
            cursor={{ fill: "#f1f5f9" }}
            formatter={(v: number) => [`${v.toFixed(1)}%`, "Indeks Prestasi"]}
            labelFormatter={(l) => `Kelas ${l}`}
            contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
          />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={36}>
            {data.map((d) => <Cell key={d.name} fill={colorOf(d.name)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {showLegend && (
        <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
          {levels.map((l) => (
            <span key={l} className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: LEVEL_PALETTE[levels.indexOf(l) % LEVEL_PALETTE.length] }} />Kelas {l}</span>
          ))}
        </div>
      )}
    </div>
  );
}
