import { createClient } from "@supabase/supabase-js";

/**
 * Client dengan service-role key — HANYA untuk server (API Route).
 * Key ini melewati RLS; jangan pernah memberi awalan NEXT_PUBLIC_ dan jangan diimpor dari komponen client.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
