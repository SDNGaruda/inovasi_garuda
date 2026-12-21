"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BarChart3, Loader2, ShieldCheck, Users } from "lucide-react";
import { Logo } from "@/components/logo";
import { createClient, isDemoMode } from "@/lib/supabase/client";
import { useRole } from "@/components/role-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import { DEMO_USERS, SCHOOL_NAME } from "@/lib/dummy-data";

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
    <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.4-4.7 3.4-8z" />
    <path fill="#34A853" d="M12 23c3 0 5.4-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1-3.7 1-2.8 0-5.2-1.9-6-4.5H2.4v2.8A11 11 0 0 0 12 23z" />
    <path fill="#FBBC05" d="M6 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.4a11 11 0 0 0 0 9.8L6 14.1z" />
    <path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.4 7.1L6 9.9c.8-2.6 3.200-4.500 6-4.500z" />
  </svg>
);

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loginDemo } = useRole();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(params.get("error") ? "Login Google gagal. Coba lagi." : "");

  useEffect(() => { if (user) router.replace("/dashboard"); }, [user, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (error) { setError("Email atau kata sandi salah."); setBusy(false); return; }
    router.replace("/dashboard");
  }

  async function google() {
    setError("");
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setError("Login Google belum diaktifkan di Supabase.");
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Panel merek */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-300 via-brand-400 to-brand-500 p-12 text-slate-900 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/25" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-brand-600/20" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm"><Logo height={36} /></div>
          <div className="leading-tight">
            <span className="block text-lg font-semibold">Si Pantas</span>
            <span className="block text-sm text-slate-800/80">Sistem Informasi Pantau Perkembangan Siswa</span>
          </div>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold leading-tight">Satu tempat untuk seluruh perjalanan belajar siswa.</h1>
          <p className="mt-3 text-slate-800">Absensi, nilai, ekskul, kedisiplinan, hingga pendampingan siswa inklusi — terangkum dalam satu Indeks Prestasi.</p>
          <ul className="mt-8 space-y-4 text-sm">
            <li className="flex items-center gap-3"><BarChart3 className="h-5 w-5 text-slate-900/70" />Indeks Prestasi otomatis, bobot bisa diatur</li>
            <li className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-slate-900/70" />Data sensitif dilindungi Row Level Security</li>
            <li className="flex items-center gap-3"><Users className="h-5 w-5 text-slate-900/70" />Akses per peran: admin, guru, BK, pembina, orang tua</li>
          </ul>
        </div>
        <p className="relative text-xs text-slate-800/80">{SCHOOL_NAME}</p>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center bg-white p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center"><Logo height={36} /></div>
            <div className="leading-tight">
              <span className="block font-semibold text-slate-900">Si Pantas</span>
              <span className="block text-xs text-slate-500">Sistem Informasi Pantau Perkembangan Siswa</span>
            </div>
          </div>
          <h2 className="text-2xl font-semibold text-slate-900">Selamat datang</h2>
          <p className="mt-1 text-sm text-slate-500">Masuk untuk melanjutkan ke dashboard.</p>

          {isDemoMode ? (
            <div className="mt-8">
              <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <b>Mode Demo</b> — data dummy, tanpa Supabase. Pilih peran untuk mencoba hak akses.
              </div>
              <div className="space-y-2">
                {DEMO_USERS.map((d) => (
                  <button
                    key={d.role}
                    onClick={() => { loginDemo(d.role as Role); router.replace("/dashboard"); }}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left transition hover:border-brand-400 hover:bg-brand-50"
                  >
                    <span>
                      <span className="block text-sm font-medium text-slate-900">{ROLE_LABEL[d.role]}</span>
                      <span className="block text-xs text-slate-500">{d.name}</span>
                    </span>
                    <span className="text-xs font-medium text-brand-700">Masuk →</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-8 space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@sekolah.sch.id" />
              </div>
              <div>
                <Label htmlFor="password">Kata sandi</Label>
                <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Masuk
              </Button>
              <div className="relative py-1 text-center text-xs text-slate-400">
                <span className="relative z-10 bg-white px-2">atau</span>
                <span className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
              </div>
              <Button type="button" variant="outline" className="w-full" onClick={google}>
                <GoogleIcon /> Masuk dengan Google
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
