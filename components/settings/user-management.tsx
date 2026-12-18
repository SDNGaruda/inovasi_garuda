"use client";

import { useMemo, useState } from "react";
import { Check, Copy, KeyRound, Loader2, Trash2, UserPlus, Users } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { Notice } from "@/components/page-header";
import { ErrorNote, LoadingBlocks } from "@/components/state-views";
import { useRole } from "@/components/role-provider";
import { fetchStudents, fetchUsers, linkStudent, updateProfile, type UserRow } from "@/lib/data";
import { createUser, deleteUser, listAuthUsers, randomPassword, updateAccount } from "@/lib/admin-users";
import { useAsync } from "@/lib/use-async";
import { isDemoMode } from "@/lib/supabase/client";
import { DEMO_USERS } from "@/lib/dummy-data";
import { ROLE_LABEL, type Role } from "@/lib/roles";

type Creds = { email: string; password: string; name: string; reset?: boolean };

export function UserManagement() {
  const { user } = useRole();
  const users = useAsync<UserRow[]>(async () =>
    isDemoMode ? DEMO_USERS.map((u) => ({ id: u.id, name: u.name, nip: u.nip, role: u.role, studentId: null })) : fetchUsers());
  const accounts = useAsync(listAuthUsers);
  const students = useAsync(fetchStudents);
  const [msg, setMsg] = useState<{ tone: "emerald" | "red"; text: string } | null>(null);
  const [local, setLocal] = useState<Record<string, Partial<UserRow>>>({});
  const [added, setAdded] = useState<(UserRow & { email: string })[]>([]); // hanya mode demo
  const [removed, setRemoved] = useState<string[]>([]);                     // hanya mode demo
  const [emails, setEmails] = useState<Record<string, string>>({});          // hasil edit email

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [creds, setCreds] = useState<Creds | null>(null);

  const emailOf = useMemo(() => {
    const m = new Map<string, string>();
    (accounts.data ?? []).forEach((a) => m.set(a.id, a.email));
    added.forEach((a) => m.set(a.id, a.email));
    Object.entries(emails).forEach(([k, v]) => m.set(k, v));
    return m;
  }, [accounts.data, added, emails]);

  const rows = useMemo(
    () => [...(users.data ?? []), ...added].filter((u) => !removed.includes(u.id)).map((u) => ({ ...u, ...local[u.id] })),
    [users.data, added, removed, local]);
  const options = useMemo(() => (students.data ?? []).map((s) => ({ id: s.id, label: `${s.name} (${s.className})` })), [students.data]);

  async function act(id: string, patch: Partial<UserRow>, p: Promise<{ ok: boolean; error?: string }>) {
    const prev = local[id];
    setLocal((l) => ({ ...l, [id]: { ...l[id], ...patch } }));
    const r = await p;
    if (r.ok) setMsg({ tone: "emerald", text: "Perubahan tersimpan." + (isDemoMode ? " (mode demo)" : "") });
    else { setMsg({ tone: "red", text: r.error ?? "Gagal menyimpan." }); setLocal((l) => ({ ...l, [id]: prev ?? {} })); }
  }

  async function onCreated(c: Creds, row: UserRow) {
    setAdding(false);
    setCreds(c);
    setMsg(null);
    if (isDemoMode) setAdded((a) => [...a, { ...row, email: c.email }]);
    else { users.reload(); accounts.reload(); }
  }

  async function remove(u: UserRow) {
    if (!window.confirm(`Hapus akun “${u.name || emailOf.get(u.id) || "tanpa nama"}”?\nAkun tidak bisa login lagi dan tindakan ini tidak bisa dibatalkan. Data absensi/nilai siswa tidak ikut terhapus.`)) return;
    const r = await deleteUser(u.id);
    if (!r.ok) { setMsg({ tone: "red", text: r.error ?? "Gagal menghapus." }); return; }
    setMsg({ tone: "emerald", text: "Akun dihapus." + (isDemoMode ? " (mode demo)" : "") });
    if (isDemoMode) setRemoved((x) => [...x, u.id]); else { users.reload(); accounts.reload(); }
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><Users className="h-4 w-4 text-brand-600" />Manajemen User</CardTitle>
            <CardDescription className="mt-1.5">
              Tambah akun baru, ubah email atau kata sandi, atur nama, NIP/NISN, role, dan hubungkan akun orang tua ke data siswa.
            </CardDescription>
          </div>
          <Button onClick={() => { setMsg(null); setAdding(true); }}><UserPlus className="h-4 w-4" />Tambah User</Button>
        </div>
      </CardHeader>
      {msg && <div className="px-5"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      <div className="px-5"><ErrorNote error={users.error} /></div>
      {!isDemoMode && accounts.error && (
        <div className="px-5"><Notice tone="amber">Kolom email tidak bisa dimuat: {accounts.error}</Notice></div>
      )}
      {users.loading ? <div className="p-5"><LoadingBlocks rows={2} /></div> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-sm">
            <thead><tr className="border-y border-slate-100 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Nama</th><th className="px-3">Email</th><th className="px-3">NIP / NISN</th><th className="px-3">Role</th><th className="px-3">Siswa terhubung</th><th className="px-5 text-right">Akun</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const self = r.id === user?.id;
                const email = emailOf.get(r.id);
                return (
                  <tr key={r.id}>
                    <td className="px-5 py-2">
                      <Input className="h-8 w-52 text-sm" defaultValue={r.name} aria-label="Nama lengkap"
                        onBlur={(e) => { const v = e.target.value.trim(); if (v !== r.name) act(r.id, { name: v }, updateProfile(r.id, { full_name: v })); }} />
                    </td>
                    <td className="px-3 text-xs text-slate-600">{email ?? <span className="text-slate-300">—</span>}</td>
                    <td className="px-3">
                      <Input className="h-8 w-40 text-sm" defaultValue={r.nip} placeholder="—" aria-label="NIP / NISN"
                        onBlur={(e) => { const v = e.target.value.trim(); if (v !== r.nip) act(r.id, { nip: v }, updateProfile(r.id, { nip_nisn: v || null })); }} />
                    </td>
                    <td className="px-3">
                      <div className="flex items-center gap-2">
                        <Select className="h-8 w-48 text-xs" value={r.role} disabled={self} title={self ? "Anda tidak bisa mengubah role sendiri" : undefined} aria-label={`Role ${r.name}`}
                          onChange={(e) => act(r.id, { role: e.target.value }, updateProfile(r.id, { role: e.target.value }))}>
                          {(Object.keys(ROLE_LABEL) as Role[]).map((k) => <option key={k} value={k}>{ROLE_LABEL[k]}</option>)}
                        </Select>
                        {self && <Badge tone="emerald">Anda</Badge>}
                      </div>
                    </td>
                    <td className="px-3">
                      {r.role === "siswa_ortu" ? (
                        <Select className="h-8 w-56 text-xs" value={r.studentId ?? ""} aria-label="Siswa terhubung"
                          onChange={(e) => act(r.id, { studentId: e.target.value || null }, linkStudent(r.id, e.target.value || null))}>
                          <option value="">— belum terhubung —</option>
                          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                        </Select>
                      ) : <span className="text-xs text-slate-300">—</span>}
                    </td>
                    <td className="px-5">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => { setMsg(null); setEditing(r); }} aria-label={`Ubah email atau kata sandi ${r.name}`}><KeyRound className="h-3.5 w-3.5" />Edit akun</Button>
                        <Button variant="ghost" size="sm" disabled={self} title={self ? "Anda tidak bisa menghapus akun sendiri" : undefined}
                          className="text-red-600 hover:bg-red-50" onClick={() => remove(r)} aria-label={`Hapus ${r.name}`}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AddUserDialog open={adding} onClose={() => setAdding(false)} onCreated={onCreated} />
      <EditAccountDialog
        user={editing} email={editing ? emailOf.get(editing.id) ?? "" : ""} onClose={() => setEditing(null)}
        onDone={(c, newEmail) => {
          if (editing && newEmail) setEmails((m) => ({ ...m, [editing.id]: newEmail }));
          setEditing(null);
          if (c) setCreds(c); else setMsg({ tone: "emerald", text: "Email diperbarui." + (isDemoMode ? " (mode demo)" : "") });
        }} />
      <Dialog open={!!creds} onClose={() => setCreds(null)} title={creds?.reset ? "Kata sandi baru" : "Akun berhasil dibuat"}>
        {creds && <CredsPanel c={creds} onClose={() => setCreds(null)} />}
      </Dialog>
    </Card>
  );
}

function CredsPanel({ c, onClose }: { c: Creds; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Si Pantas\nEmail: ${c.email}\nKata sandi: ${c.password}`;
  return (
    <div className="space-y-3">
      <Notice tone="amber">Catat kata sandi ini sekarang. Demi keamanan, kata sandi tidak bisa ditampilkan lagi nanti (hanya bisa diatur ulang).</Notice>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
        <p className="text-xs text-slate-500">{c.name}</p>
        <p className="mt-1"><span className="text-slate-500">Email:</span> <b className="break-all">{c.email}</b></p>
        <p><span className="text-slate-500">Kata sandi:</span> <b className="font-mono">{c.password}</b></p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { /* clipboard diblokir */ } }}>
          {copied ? <><Check className="h-4 w-4" />Tersalin</> : <><Copy className="h-4 w-4" />Salin</>}
        </Button>
        <Button onClick={onClose}>Selesai</Button>
      </div>
    </div>
  );
}

function PasswordField({ value, onChange, optional }: { value: string; onChange: (v: string) => void; optional?: boolean }) {
  return (
    <div>
      <Label htmlFor="pw">Kata sandi{optional ? " baru (kosongkan jika tidak diubah)" : ""}</Label>
      <div className="flex gap-2">
        <Input id="pw" value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" className="font-mono" placeholder="Minimal 8 karakter" />
        <Button type="button" variant="outline" onClick={() => onChange(randomPassword())}>Buat acak</Button>
      </div>
    </div>
  );
}

function AddUserDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (c: Creds, row: UserRow) => void }) {
  const [f, setF] = useState({ name: "", email: "", role: "guru", nip: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!f.name.trim()) return setErr("Nama lengkap wajib diisi.");
    if (f.password.length < 8) return setErr("Kata sandi minimal 8 karakter (bisa pakai “Buat acak”).");
    setBusy(true);
    const r = await createUser({ email: f.email.trim(), password: f.password, full_name: f.name.trim(), role: f.role, nip: f.nip.trim() || undefined });
    setBusy(false);
    if (!r.ok) return setErr(r.error ?? "Gagal membuat akun.");
    onCreated({ email: f.email.trim().toLowerCase(), password: f.password, name: f.name.trim() },
      { id: r.id ?? "", name: f.name.trim(), nip: f.nip.trim(), role: f.role, studentId: null });
    setF({ name: "", email: "", role: "guru", nip: "", password: "" });
  }

  return (
    <Dialog open={open} onClose={onClose} title="Tambah User">
      <form onSubmit={submit} className="space-y-3">
        {err && <Notice tone="red">{err}</Notice>}
        <div><Label htmlFor="nm">Nama lengkap</Label><Input id="nm" value={f.name} onChange={(e) => set("name")(e.target.value)} required /></div>
        <div><Label htmlFor="em">Email</Label><Input id="em" type="email" value={f.email} onChange={(e) => set("email")(e.target.value)} required /></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><Label htmlFor="rl">Role</Label>
            <Select id="rl" value={f.role} onChange={(e) => set("role")(e.target.value)}>
              {(Object.keys(ROLE_LABEL) as Role[]).map((k) => <option key={k} value={k}>{ROLE_LABEL[k]}</option>)}
            </Select>
          </div>
          <div><Label htmlFor="np">NIP / NISN (opsional)</Label><Input id="np" value={f.nip} onChange={(e) => set("nip")(e.target.value)} /></div>
        </div>
        <PasswordField value={f.password} onChange={set("password")} />
        {f.role === "siswa_ortu" && <p className="text-xs text-slate-500">Setelah dibuat, hubungkan akun ini ke siswa lewat kolom “Siswa terhubung” di tabel.</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Buat akun</Button>
        </div>
      </form>
    </Dialog>
  );
}

function EditAccountDialog({ user, email, onClose, onDone }: {
  user: UserRow | null; email: string; onClose: () => void; onDone: (c: Creds | null, newEmail?: string) => void;
}) {
  const [em, setEm] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [seed, setSeed] = useState<string | null>(null);

  // isi ulang form setiap kali dialog dibuka untuk user berbeda
  if (user && seed !== user.id) { setSeed(user.id); setEm(email); setPw(""); setErr(""); }
  if (!user && seed !== null) setSeed(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setErr("");
    const newEmail = em.trim().toLowerCase();
    const emailChanged = newEmail !== "" && newEmail !== email.toLowerCase();
    if (!emailChanged && !pw) return setErr("Belum ada yang diubah.");
    if (pw && pw.length < 8) return setErr("Kata sandi minimal 8 karakter.");
    setBusy(true);
    const r = await updateAccount(user.id, { email: emailChanged ? newEmail : undefined, password: pw || undefined });
    setBusy(false);
    if (!r.ok) return setErr(r.error ?? "Gagal memperbarui akun.");
    onDone(pw ? { email: newEmail || email, password: pw, name: user.name, reset: true } : null, emailChanged ? newEmail : undefined);
  }

  return (
    <Dialog open={!!user} onClose={onClose} title={`Edit akun${user?.name ? ` — ${user.name}` : ""}`}>
      <form onSubmit={submit} className="space-y-3">
        {err && <Notice tone="red">{err}</Notice>}
        <div><Label htmlFor="eem">Email</Label><Input id="eem" type="email" value={em} onChange={(e) => setEm(e.target.value)} placeholder={isDemoMode ? "(mode demo)" : ""} /></div>
        <PasswordField value={pw} onChange={setPw} optional />
        <p className="text-xs text-slate-500">Nama, NIP/NISN, dan role diubah langsung di tabel.</p>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Simpan</Button>
        </div>
      </form>
    </Dialog>
  );
}
