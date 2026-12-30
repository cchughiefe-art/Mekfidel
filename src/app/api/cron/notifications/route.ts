import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { processNotificationOutbox } from "@/lib/notifications/outbox";
import { requireCronSecret } from "@/lib/server/api-helpers";

export const dynamic = "force-dynamic";

/**
 * Retries due notification_outbox rows (exponential backoff, max 5 attempts).
 * Requires CRON_SECRET. POST is the contract; GET is accepted for Vercel Cron.
 */
async function run(request: Request) {
  const denied = requireCronSecret(request);
  if (denied) return denied;
  try {
    const result = await processNotificationOutbox(
      createServiceRoleClient(),
      20,
    );
    return NextResponse.json({ success: true, ...result });
  } catch {
    return NextResponse.json(
      { error: "Notification job failed" },
      { status: 503 },
    );
  }
}

export const GET = run;
export const POST = run;
