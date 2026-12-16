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

const LEVEL_COLOR = { VII: "#0EA5E9", VIII: "#8B5CF6", IX: "#10B981" } as const;

export function ClassBarChart({ data }: { data: { name: string; value: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
          <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
          <Tooltip
            cursor={{ fill: "#f1f5f9" }}
            formatter={(v: number) => [`${v.toFixed(1)}%`, "Indeks Prestasi"]}
            contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
          />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={36}>
            {data.map((d) => {
              const level = d.name.split("-")[0] as keyof typeof LEVEL_COLOR;
              return <Cell key={d.name} fill={LEVEL_COLOR[level] ?? "#10B981"} />;
            })}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="mt-1 flex justify-center gap-4 text-[11px] text-slate-500">
        {Object.entries(LEVEL_COLOR).map(([k, c]) => (
          <span key={k} className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: c }} />Kelas {k}</span>
        ))}
      </div>
    </div>
  );
}
