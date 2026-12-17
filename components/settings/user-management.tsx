"use client";

import { useMemo, useState } from "react";
import { Users } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Notice } from "@/components/page-header";
import { ErrorNote, LoadingBlocks } from "@/components/state-views";
import { useRole } from "@/components/role-provider";
import { fetchStudents, fetchUsers, linkStudent, updateProfile, type UserRow } from "@/lib/data";
import { useAsync } from "@/lib/use-async";
import { isDemoMode } from "@/lib/supabase/client";
import { DEMO_USERS } from "@/lib/dummy-data";
import { ROLE_LABEL, type Role } from "@/lib/roles";

export function UserManagement() {
  const { user } = useRole();
  const users = useAsync<UserRow[]>(async () =>
    isDemoMode ? DEMO_USERS.map((u) => ({ id: u.id, name: u.name, nip: u.nip, role: u.role, studentId: null })) : fetchUsers());
  const students = useAsync(fetchStudents);
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);
  const [local, setLocal] = useState<Record<string, Partial<UserRow>>>({});

  const rows = useMemo(() => (users.data ?? []).map((u) => ({ ...u, ...local[u.id] })), [users.data, local]);
  const options = useMemo(() => (students.data ?? []).map((s) => ({ id: s.id, label: `${s.name} (${s.className})` })), [students.data]);

  async function act(id: string, patch: Partial<UserRow>, p: Promise<{ ok: boolean; error?: string }>) {
    const prev = local[id];
    setLocal((l) => ({ ...l, [id]: { ...l[id], ...patch } }));
    const r = await p;
    if (r.ok) setMsg({ tone: "emerald", text: "Perubahan tersimpan." + (isDemoMode ? " (mode demo)" : "") });
    else { setMsg({ tone: "red", text: r.error ?? "Gagal menyimpan." }); setLocal((l) => ({ ...l, [id]: prev ?? {} })); }
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Users className="h-4 w-4 text-emerald-600" />Manajemen User</CardTitle>
        <CardDescription>
          Akun dibuat di Supabase (Authentication → Users). Di sini Anda mengatur nama, NIP/NISN, role, dan menghubungkan akun orang tua ke data siswa.
          Akun baru otomatis berperan “Siswa / Orang Tua”.
        </CardDescription>
      </CardHeader>
      {msg && <div className="px-5"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      <div className="px-5"><ErrorNote error={users.error} /></div>
      {users.loading ? <div className="p-5"><LoadingBlocks rows={2} /></div> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead><tr className="border-y border-slate-100 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Nama</th><th className="px-3">NIP / NISN</th><th className="px-3">Role</th><th className="px-5">Siswa terhubung</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const self = r.id === user?.id;
                return (
                  <tr key={r.id}>
                    <td className="px-5 py-2">
                      <Input className="h-8 w-56 text-sm" defaultValue={r.name} aria-label="Nama lengkap"
                        onBlur={(e) => { const v = e.target.value.trim(); if (v !== r.name) act(r.id, { name: v }, updateProfile(r.id, { full_name: v })); }} />
                    </td>
                    <td className="px-3">
                      <Input className="h-8 w-44 text-sm" defaultValue={r.nip} placeholder="—" aria-label="NIP / NISN"
                        onBlur={(e) => { const v = e.target.value.trim(); if (v !== r.nip) act(r.id, { nip: v }, updateProfile(r.id, { nip_nisn: v || null })); }} />
                    </td>
                    <td className="px-3">
                      <div className="flex items-center gap-2">
                        <Select className="h-8 w-52 text-xs" value={r.role} disabled={self} title={self ? "Anda tidak bisa mengubah role sendiri" : undefined} aria-label={`Role ${r.name}`}
                          onChange={(e) => act(r.id, { role: e.target.value }, updateProfile(r.id, { role: e.target.value }))}>
                          {(Object.keys(ROLE_LABEL) as Role[]).map((k) => <option key={k} value={k}>{ROLE_LABEL[k]}</option>)}
                        </Select>
                        {self && <Badge tone="emerald">Anda</Badge>}
                      </div>
                    </td>
                    <td className="px-5">
                      {r.role === "siswa_ortu" ? (
                        <Select className="h-8 w-64 text-xs" value={r.studentId ?? ""} aria-label="Siswa terhubung"
                          onChange={(e) => act(r.id, { studentId: e.target.value || null }, linkStudent(r.id, e.target.value || null))}>
                          <option value="">— belum terhubung —</option>
                          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                        </Select>
                      ) : <span className="text-xs text-slate-300">—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
