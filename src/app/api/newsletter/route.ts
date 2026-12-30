import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  clientIp,
  consumeLimit,
  readJsonBody,
  tooManyRequests,
} from "@/lib/server/api-helpers";
import {
  newNewsletterToken,
  sendNewsletterConfirmation,
} from "@/lib/server/newsletter";

/**
 * Double opt-in subscribe: POST { email, consent: true } stores a pending
 * subscriber and emails a confirmation link (Resend). The subscriber is
 * only confirmed via GET /api/newsletter/confirm?token=...; unsubscribe via
 * GET/POST /api/newsletter/unsubscribe?token=... (link in every email).
 * Responses are identical whether or not the email was already subscribed.
 */
export async function POST(request: Request) {
  try {
    const parsed = z
      .object({
        email: z.string().trim().email().max(254).toLowerCase(),
        consent: z.literal(true),
      })
      .strict()
      .safeParse(await readJsonBody(request, 4096));
    if (!parsed.success)
      return NextResponse.json(
        { error: "Enter a valid email and consent to updates." },
        { status: 400 },
      );
    const { email } = parsed.data;
    const db = createServiceRoleClient();
    if (!(await consumeLimit(db, "newsletter-ip", clientIp(request), 5, 3600)))
      return tooManyRequests(3600, "Please wait before subscribing again.");
    if (!(await consumeLimit(db, "newsletter-email", email, 3, 3600)))
      return tooManyRequests(3600, "Please wait before subscribing again.");

    const { data: existing } = await db
      .from("newsletter_subscribers")
      .select("id,status")
      .eq("email", email)
      .maybeSingle();
    if (existing?.status === "confirmed")
      return NextResponse.json({
        success: true,
        message: "Please check your email to confirm your subscription.",
      });

    const confirm = newNewsletterToken();
    const unsubscribe = newNewsletterToken();
    const now = new Date();
    const { error } = await db.from("newsletter_subscribers").upsert(
      {
        email,
        consented_at: now.toISOString(),
        status: "pending",
        confirm_token_hash: confirm.hash,
        confirm_expires_at: new Date(
          now.getTime() + 48 * 60 * 60 * 1000,
        ).toISOString(),
        unsubscribe_token_hash: unsubscribe.hash,
        confirmed_at: null,
        unsubscribed_at: null,
      },
      { onConflict: "email" },
    );
    if (error) throw new Error("subscribe failed");
    await sendNewsletterConfirmation(email, confirm.token, unsubscribe.token);
    return NextResponse.json({
      success: true,
      message: "Please check your email to confirm your subscription.",
    });
  } catch {
    return NextResponse.json(
      { error: "Could not save your subscription. Please try again." },
      { status: 503 },
    );
  }
}
