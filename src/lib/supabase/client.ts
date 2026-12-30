import { createBrowserClient } from "@supabase/ssr";
import { withFetchTimeout } from "@/lib/site/fetch-timeout";

export function createClient() {
  // Placeholder endpoint when unconfigured: queries then fail as ordinary
  // query errors (handled with fallback UI) instead of throwing here and
  // taking down every client component that touches Supabase.
  // The timeout wrapper stops a paused/slow Supabase leaving the storefront
  // in a loading state indefinitely (audit R5).
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://unconfigured.supabase.co",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "unconfigured-anon-key",
    { global: { fetch: withFetchTimeout(fetch, 10000) } },
  );
}
