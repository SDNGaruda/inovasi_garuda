"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell, CalendarClock, CheckCheck, ClipboardCheck, HeartHandshake, Link2, Loader2, School, ShieldAlert, Trophy, UserCheck, UserX,
} from "lucide-react";
import { useRole } from "@/components/role-provider";
import { fetchNotifications, type Notif, type NotifKind } from "@/lib/notifications";
import { cn } from "@/lib/utils";

const ICON: Record<NotifKind, typeof Bell> = {
  absensi: ClipboardCheck, alpa: UserX, pelanggaran: ShieldAlert, program: CalendarClock,
  inklusi: HeartHandshake, akun: Link2, kelas: School, ekskul: Trophy, anak: UserCheck,
};
const TONE = {
  red: "bg-red-50 text-red-600",
  amber: "bg-amber-50 text-amber-600",
  sky: "bg-sky-50 text-sky-600",
} as const;

const REFRESH_MS = 5 * 60 * 1000;

/** Daftar id notifikasi yang sudah dibaca, disimpan per pengguna di browser ini. */
function useReadIds(userId?: string) {
  const key = userId ? `sipantas_notif_read_${userId}` : null;
  const [read, setRead] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!key) return;
    try { setRead(new Set(JSON.parse(localStorage.getItem(key) ?? "[]"))); } catch { setRead(new Set()); }
  }, [key]);
  const save = useCallback((next: Set<string>) => {
    setRead(next);
    if (!key) return;
    try { localStorage.setItem(key, JSON.stringify([...next].slice(-200))); } catch { /* penyimpanan diblokir: abaikan */ }
  }, [key]);
  return [read, save] as const;
}

export function NotificationBell() {
  const { user } = useRole();
  const pathname = usePathname();
  const [items, setItems] = useState<Notif[] | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [read, saveRead] = useReadIds(user?.id);
  const box = useRef<HTMLDivElement>(null);
  const lastLoad = useRef(0);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setItems(await fetchNotifications({ id: user.id, role: user.role }));
      setError(false);
    } catch { setError(true); }
    lastLoad.current = Date.now();
    setLoading(false);
  }, [user]);

  // muat saat login, lalu berkala, saat tab kembali aktif, dan setelah ada perubahan data
  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    const onVisible = () => document.visibilityState === "visible" && Date.now() - lastLoad.current > 60_000 && load();
    let debounce: ReturnType<typeof setTimeout>;
    const onChanged = () => { clearTimeout(debounce); debounce = setTimeout(load, 800); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("sipantas:data-changed", onChanged);
    return () => {
      clearInterval(t); clearTimeout(debounce);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("sipantas:data-changed", onChanged);
    };
  }, [load]);

  // tutup panel saat pindah halaman, klik di luar, atau tekan Esc
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const unread = useMemo(() => (items ?? []).filter((n) => !read.has(n.id)).length, [items, read]);
  const markAll = () => saveRead(new Set([...read, ...(items ?? []).map((n) => n.id)]));
  const markOne = (id: string) => { if (!read.has(id)) saveRead(new Set([...read, id])); };

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && Date.now() - lastLoad.current > 15_000) load(); // segarkan saat dibuka
  }

  return (
    <div ref={box} className="relative">
      <button
        onClick={toggle}
        className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100"
        aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
        aria-haspopup="dialog" aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog" aria-label="Notifikasi"
          className="fixed inset-x-3 top-[4.25rem] z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Notifikasi</h2>
            {unread > 0 && (
              <button onClick={markAll} className="flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
                <CheckCheck className="h-3.5 w-3.5" />Tandai semua dibaca
              </button>
            )}
          </div>

          <div className="max-h-[min(70vh,26rem)] overflow-y-auto">
            {items === null && !error && (
              <p className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Memuat…</p>
            )}
            {error && (
              <div className="px-4 py-8 text-center text-sm text-slate-500">
                Gagal memuat notifikasi.{" "}
                <button onClick={load} className="font-medium text-brand-700 hover:underline">Coba lagi</button>
              </div>
            )}
            {items && items.length === 0 && !error && (
              <div className="px-4 py-10 text-center">
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400"><CheckCheck className="h-5 w-5" /></div>
                <p className="text-sm font-medium text-slate-700">Tidak ada notifikasi</p>
                <p className="text-xs text-slate-400">Semua sudah beres untuk saat ini.</p>
              </div>
            )}
            {items && items.length > 0 && (
              <ul className="divide-y divide-slate-100">
                {items.map((n) => {
                  const Icon = ICON[n.kind];
                  const isNew = !read.has(n.id);
                  return (
                    <li key={n.id}>
                      <Link href={n.href} onClick={() => { markOne(n.id); setOpen(false); }}
                        className={cn("flex gap-3 px-4 py-3 hover:bg-slate-50", isNew && "bg-brand-50/40")}>
                        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", TONE[n.tone])}><Icon className="h-4 w-4" /></span>
                        <span className="min-w-0 flex-1">
                          <span className={cn("block text-sm text-slate-900", isNew ? "font-semibold" : "font-medium")}>{n.title}</span>
                          <span className="mt-0.5 block text-xs text-slate-500">{n.body}</span>
                        </span>
                        {isNew && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-label="Belum dibaca" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
