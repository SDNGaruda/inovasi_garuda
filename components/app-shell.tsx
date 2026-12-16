"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { useRole } from "@/components/role-provider";
import { Sidebar } from "@/components/sidebar";
import { Header } from "@/components/header";
import { Skeleton } from "@/components/ui/skeleton";
import { canAccess } from "@/lib/roles";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useRole();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-canvas p-8">
        <Skeleton className="mb-6 h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      </div>
    );
  }

  const allowed = canAccess(pathname, user.role);

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar role={user.role} open={open} onClose={() => setOpen(false)} />
      <div className="app-main lg:pl-64">
        <Header onMenu={() => setOpen(true)} />
        <main className="mx-auto max-w-[1400px] p-4 sm:p-6">
          {allowed ? children : (
            <div className="mx-auto mt-20 max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-card">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">Akses dibatasi</h2>
              <p className="mt-1 text-sm text-slate-500">Role Anda tidak memiliki izin untuk membuka halaman ini.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
