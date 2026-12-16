"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient, isDemoMode } from "@/lib/supabase/client";
import { DEMO_USERS } from "@/lib/dummy-data";
import type { Role } from "@/lib/roles";

export type SessionUser = { id: string; name: string; role: Role; email?: string };

type Ctx = {
  user: SessionUser | null;
  loading: boolean;
  isDemo: boolean;
  loginDemo: (role: Role) => void;
  logout: () => Promise<void>;
};

const RoleContext = createContext<Ctx | null>(null);
const DEMO_KEY = "sim_demo_role";

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loginDemo = useCallback((role: Role) => {
    const u = DEMO_USERS.find((d) => d.role === role)!;
    try { localStorage.setItem(DEMO_KEY, role); } catch { /* abaikan */ }
    setUser({ id: u.id, name: u.name, role });
  }, []);

  useEffect(() => {
    if (isDemoMode) {
      let saved: string | null = null;
      try { saved = localStorage.getItem(DEMO_KEY); } catch { /* abaikan */ }
      const u = DEMO_USERS.find((d) => d.role === saved);
      if (u) setUser({ id: u.id, name: u.name, role: u.role });
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const load = async () => {
      const { data: { user: au } } = await supabase.auth.getUser();
      if (!au) { setUser(null); setLoading(false); return; }
      const { data: p } = await supabase.from("profiles").select("full_name, role").eq("id", au.id).single();
      setUser({
        id: au.id,
        name: p?.full_name || au.email || "Pengguna",
        role: (p?.role as Role) ?? "siswa_ortu",
        email: au.email ?? undefined,
      });
      setLoading(false);
    };
    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => { load(); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const logout = useCallback(async () => {
    if (isDemoMode) {
      try { localStorage.removeItem(DEMO_KEY); } catch { /* abaikan */ }
      setUser(null);
    } else {
      await createClient().auth.signOut();
      setUser(null);
    }
    window.location.href = "/login";
  }, []);

  const value = useMemo(() => ({ user, loading, isDemo: isDemoMode, loginDemo, logout }), [user, loading, loginDemo, logout]);
  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useRole harus dipakai di dalam RoleProvider");
  return ctx;
}
