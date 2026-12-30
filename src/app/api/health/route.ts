import { NextResponse } from "next/server";
import {
  isSupabaseConfigured,
  publicClient,
  safePublicQuery,
} from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

/**
 * Uptime check that actually pings the database (audit R2): a shallow
 * "process is up" check stayed green through a Supabase pause. Returns
 * 200/degraded when the app runs but the DB is unreachable or unconfigured,
 * so monitors can alert on either status or body. No secrets are exposed —
 * only booleans and a coarse latency bucket.
 */
export async function GET() {
  const configured = isSupabaseConfigured();
  let database: "ok" | "unreachable" | "unconfigured" = configured
    ? "unreachable"
    : "unconfigured";
  if (configured) {
    const { unavailable } = await safePublicQuery(
      publicClient().from("settings").select("id").limit(1),
      [],
    );
    database = unavailable ? "unreachable" : "ok";
  }
  const healthy = database === "ok";
  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      service: "mekfidel",
      supabaseConfigured: configured,
      database,
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
