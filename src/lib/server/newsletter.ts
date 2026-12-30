import "server-only";
import { createHash, randomBytes } from "node:crypto";

export function newNewsletterToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashNewsletterToken(token) };
}

export function hashNewsletterToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newsletterSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL || "https://mekfidel.vercel.app"
  ).replace(/\/$/, "");
}

/** Send the double opt-in confirmation via Resend when configured. */
export async function sendNewsletterConfirmation(
  email: string,
  confirmToken: string,
  unsubscribeToken: string,
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !from) {
    console.error(
      "Newsletter confirmation email skipped: RESEND_API_KEY/RESEND_FROM_EMAIL not configured",
    );
    return false;
  }
  const base = newsletterSiteUrl();
  const text = [
    "Confirm your Mekfidel newsletter subscription:",
    `${base}/api/newsletter/confirm?token=${confirmToken}`,
    "",
    "If you did not request this, ignore this email or unsubscribe:",
    `${base}/api/newsletter/unsubscribe?token=${unsubscribeToken}`,
  ].join("\n");
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
        "idempotency-key": `newsletter-confirm:${hashNewsletterToken(confirmToken)}`,
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Confirm your Mekfidel subscription",
        text,
      }),
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function newsletterTextResponse(message: string, status = 200) {
  return new Response(message, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
