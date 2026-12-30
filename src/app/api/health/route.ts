import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

// Lightweight uptime check: no secrets, no database query.
export function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "mekfidel",
      supabaseConfigured: isSupabaseConfigured(),
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
