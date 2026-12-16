"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Info, Settings } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRole } from "@/components/role-provider";
import { getSettings, validateHttpsUrl } from "@/lib/settings";
import { cn } from "@/lib/utils";

export default function PresensiGuruPage() {
  const { user } = useRole();
  const [url, setUrl] = useState<string | null>(null);   // null = sedang memuat konfigurasi
  const [loaded, setLoaded] = useState(false);            // iframe selesai dimuat
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    getSettings()
      .then((s) => setUrl(validateHttpsUrl(s.teacher_attendance_url ?? "") ?? ""))
      .catch(() => setUrl(""));
  }, []);

  // Jika iframe tak kunjung selesai (mis. diblokir X-Frame-Options), tampilkan petunjuk.
  useEffect(() => {
    if (!url || loaded) return;
    const t = setTimeout(() => setSlow(true), 10000);
    return () => clearTimeout(t);
  }, [url, loaded]);

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">Presensi Kehadiran Guru</h1>
          <p className="mt-1 text-sm text-slate-500">Sistem presensi eksternal (selfie &amp; lokasi GPS) ditampilkan langsung di sini.</p>
        </div>
        {url ? (
          <a
            href={url} target="_blank" rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "outline" }), "shrink-0")}
          >
            <ExternalLink className="h-4 w-4" /> Buka di Tab Baru
          </a>
        ) : (
          <Button variant="outline" disabled><ExternalLink className="h-4 w-4" /> Buka di Tab Baru</Button>
        )}
      </div>

      {url === "" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
          <p className="font-medium">URL sistem presensi belum diatur atau tidak valid.</p>
          <p className="mt-1">URL harus diawali <code>https://</code>.{" "}
            {user?.role === "admin"
              ? <Link href="/pengaturan" className="inline-flex items-center gap-1 font-medium underline"><Settings className="h-3.5 w-3.5" />Atur di Pengaturan</Link>
              : "Hubungi admin untuk mengaturnya."}
          </p>
        </div>
      )}

      {url && (
        <>
          {slow && (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-800">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              Jika halaman tampak kosong, situs presensi kemungkinan memblokir tampilan embed (X-Frame-Options). Gunakan tombol <b className="mx-1">Buka di Tab Baru</b>.
            </div>
          )}
          <div className="relative">
            {!loaded && (
              <div className="absolute inset-0 z-10 flex flex-col gap-4 rounded-xl border bg-white p-6 shadow-sm" aria-busy="true" aria-label="Memuat sistem presensi">
                <Skeleton className="h-8 w-1/3" />
                <Skeleton className="h-40 w-full" />
                <div className="grid grid-cols-3 gap-4"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
                <p className="mt-auto text-center text-xs text-slate-400">Memuat sistem presensi…</p>
              </div>
            )}
            <iframe
              key={url}
              src={url}
              title="Sistem Presensi Guru"
              className="h-[calc(100vh-8rem)] min-h-[480px] w-full rounded-xl border bg-white shadow-sm"
              allow="camera; microphone; geolocation; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={() => setLoaded(true)}
            />
          </div>
        </>
      )}

      {url === null && <Skeleton className="h-[60vh] w-full" />}
    </>
  );
}
