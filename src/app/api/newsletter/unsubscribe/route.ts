import { createServiceRoleClient } from "@/lib/supabase/server";
import {
  clientIp,
  consumeLimit,
  readJsonBody,
} from "@/lib/server/api-helpers";
import {
  hashNewsletterToken,
  newsletterTextResponse,
} from "@/lib/server/newsletter";

export const dynamic = "force-dynamic";

async function unsubscribe(request: Request, token: string) {
  if (!token || token.length > 200)
    return newsletterTextResponse("This unsubscribe link is invalid.", 400);
  try {
    const db = createServiceRoleClient();
    if (
      !(await consumeLimit(
        db,
        "newsletter-unsubscribe-ip",
        clientIp(request),
        20,
        3600,
      ))
    )
      return newsletterTextResponse("Too many attempts. Try again later.", 429);
    const { data: subscriber } = await db
      .from("newsletter_subscribers")
      .select("id,status")
      .eq("unsubscribe_token_hash", hashNewsletterToken(token))
      .maybeSingle();
    if (!subscriber)
      return newsletterTextResponse("This unsubscribe link is invalid.", 400);
    if (subscriber.status !== "unsubscribed") {
      const { error } = await db
        .from("newsletter_subscribers")
        .update({
          status: "unsubscribed",
          unsubscribed_at: new Date().toISOString(),
          confirm_token_hash: null,
          confirm_expires_at: null,
        })
        .eq("id", subscriber.id);
      if (error) throw new Error("unsubscribe failed");
    }
    return newsletterTextResponse(
      "You have been unsubscribed from the Mekfidel newsletter.",
    );
  } catch {
    return newsletterTextResponse(
      "Unsubscribe failed. Please try again later.",
      503,
    );
  }
}

export async function GET(request: Request) {
  return unsubscribe(
    request,
    new URL(request.url).searchParams.get("token") || "",
  );
}

export async function POST(request: Request) {
  const queryToken = new URL(request.url).searchParams.get("token") || "";
  if (queryToken) return unsubscribe(request, queryToken);
  const body = (await readJsonBody(request, 4096).catch(() => ({}))) as {
    token?: unknown;
  };
  return unsubscribe(
    request,
    typeof body.token === "string" ? body.token : "",
  );
}
