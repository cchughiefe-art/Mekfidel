import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { requireCronSecret } from "@/lib/server/api-helpers";

export const dynamic = "force-dynamic";

/**
 * Cancels pending orders past their 48h reservation (stock is restored by
 * the guard trigger) and prunes AI change requests older than 180 days.
 * Requires CRON_SECRET. POST is the contract; GET is accepted because
 * Vercel Cron invokes GET with the same Authorization header.
 */
async function run(request: Request) {
  const denied = requireCronSecret(request);
  if (denied) return denied;
  try {
    const db = createServiceRoleClient();
    const { data: expired, error } = await db.rpc("expire_pending_orders");
    if (error) throw new Error("expire failed");
    const { data: pruned } = await db.rpc("prune_ai_change_requests");
    return NextResponse.json({
      success: true,
      expiredOrders: expired ?? 0,
      prunedAiRequests: pruned ?? 0,
    });
  } catch {
    return NextResponse.json(
      { error: "Expiry job failed" },
      { status: 503 },
    );
  }
}

export const GET = run;
export const POST = run;
