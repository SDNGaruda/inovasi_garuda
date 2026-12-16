"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronRight, LogOut, Menu } from "lucide-react";
import { NAV, ROLE_LABEL, type Role } from "@/lib/roles";
import { initials } from "@/lib/utils";
import { useRole } from "@/components/role-provider";
import { DEMO_USERS } from "@/lib/dummy-data";
import { Select } from "@/components/ui/input";

export function Header({ onMenu }: { onMenu: () => void }) {
  const { user, logout, isDemo, loginDemo } = useRole();
  const pathname = usePathname();
  const [today, setToday] = useState("");

  useEffect(() => {
    setToday(new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  }, []);

  const current = NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
      <button onClick={onMenu} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Buka menu">
        <Menu className="h-5 w-5" />
      </button>

      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
        <Link href="/dashboard" className="hidden text-slate-400 hover:text-slate-600 sm:inline">Beranda</Link>
        <ChevronRight className="hidden h-3.5 w-3.5 text-slate-300 sm:inline" />
        <span className="truncate font-medium text-slate-900">{current?.label ?? "Halaman"}</span>
      </nav>

      <div className="ml-auto flex items-center gap-2 sm:gap-4">
        <span className="hidden text-xs text-slate-500 md:inline" suppressHydrationWarning>{today}</span>

        {isDemo && user && (
          <Select
            aria-label="Ganti role (demo)"
            className="hidden h-8 w-56 text-xs sm:block"
            value={user.role}
            onChange={(e) => loginDemo(e.target.value as Role)}
          >
            {DEMO_USERS.map((d) => <option key={d.role} value={d.role}>Demo: {ROLE_LABEL[d.role]}</option>)}
          </Select>
        )}

        <button className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Notifikasi">
          <Bell className="h-5 w-5" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
        </button>

        {user && (
          <div className="flex items-center gap-3 border-l border-slate-200 pl-3 sm:pl-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-700">
              {initials(user.name)}
            </div>
            <div className="hidden leading-tight sm:block">
              <p className="max-w-[160px] truncate text-sm font-medium text-slate-900">{user.name}</p>
              <p className="text-[11px] text-slate-500">{ROLE_LABEL[user.role]}</p>
            </div>
            <button onClick={logout} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" aria-label="Keluar">
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
