import { createBrowserClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Mode demo: data dummy + login pilih role. Aktif jika diminta atau Supabase belum dikonfigurasi. */
export const isDemoMode =
  process.env.NEXT_PUBLIC_DEMO_MODE === "true" || !url || !anon;

export function createClient() {
  return createBrowserClient(url!, anon!);
}
