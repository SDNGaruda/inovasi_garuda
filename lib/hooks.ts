"use client";
import { useEffect, useState } from "react";
import { isDemoMode } from "@/lib/supabase/client";
import { fetchStudents } from "@/lib/data";
import { getSettings, DEFAULT_SETTINGS } from "@/lib/settings";
import { OWN_STUDENT, type Student } from "@/lib/dummy-data";
import { useAsync } from "@/lib/use-async";

/** Siswa milik akun siswa_ortu yang sedang login (RLS hanya mengembalikan anaknya). */
export function useOwnStudent() {
  const { data, loading, error } = useAsync<Student | null>(async () =>
    isDemoMode ? OWN_STUDENT : (await fetchStudents())[0] ?? null);
  return { student: data ?? null, loading, error };
}

export function useSettings() {
  return useAsync(getSettings);
}

let cachedName: string | null = null;
export function useSchoolName() {
  const [name, setName] = useState(cachedName ?? DEFAULT_SETTINGS.school_name);
  useEffect(() => {
    getSettings().then((s) => { cachedName = s.school_name; setName(s.school_name); }).catch(() => {});
  }, []);
  return name;
}
