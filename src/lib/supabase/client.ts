import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  // Placeholder endpoint when unconfigured: queries then fail as ordinary
  // query errors (handled with fallback UI) instead of throwing here and
  // taking down every client component that touches Supabase.
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://unconfigured.supabase.co",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "unconfigured-anon-key",
  );
}
