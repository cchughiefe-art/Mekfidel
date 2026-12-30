import { createServiceRoleClient } from "@/lib/supabase/server";
import { clientIp, consumeLimit } from "@/lib/server/api-helpers";
import {
  hashNewsletterToken,
  newsletterTextResponse,
} from "@/lib/server/newsletter";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") || "";
  if (!token || token.length > 200)
    return newsletterTextResponse("This confirmation link is invalid.", 400);
  try {
    const db = createServiceRoleClient();
    if (
      !(await consumeLimit(db, "newsletter-confirm-ip", clientIp(request), 20, 3600))
    )
      return newsletterTextResponse("Too many attempts. Try again later.", 429);
    const { data: subscriber } = await db
      .from("newsletter_subscribers")
      .select("id,status,confirm_expires_at")
      .eq("confirm_token_hash", hashNewsletterToken(token))
      .maybeSingle();
    if (!subscriber)
      return newsletterTextResponse("This confirmation link is invalid.", 400);
    if (subscriber.status === "confirmed")
      return newsletterTextResponse("Your subscription is already confirmed.");
    if (
      subscriber.confirm_expires_at &&
      new Date(subscriber.confirm_expires_at) < new Date()
    )
      return newsletterTextResponse(
        "This confirmation link has expired. Please subscribe again.",
        400,
      );
    const { error } = await db
      .from("newsletter_subscribers")
      .update({
        status: "confirmed",
        confirmed_at: new Date().toISOString(),
        confirm_token_hash: null,
        confirm_expires_at: null,
      })
      .eq("id", subscriber.id);
    if (error) throw new Error("confirm failed");
    return newsletterTextResponse(
      "Thank you. Your Mekfidel newsletter subscription is confirmed.",
    );
  } catch {
    return newsletterTextResponse(
      "Confirmation failed. Please try again later.",
      503,
    );
  }
}
