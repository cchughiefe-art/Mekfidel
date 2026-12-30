/**
 * Dependency-free, env-optional error reporting.
 *
 * When NEXT_PUBLIC_SENTRY_DSN is set, errors are sent to Sentry's envelope
 * endpoint with a plain fetch (no SDK dependency, no PII: only the error
 * name/message, digest and path). When it is unset this is a no-op apart
 * from a console.error, so local/dev behaviour is unchanged.
 *
 * To enable: create a Sentry project, set NEXT_PUBLIC_SENTRY_DSN in Vercel
 * (and locally if wanted), redeploy. See docs/ERROR-TRACKING.md.
 */

interface ParsedDsn {
  envelopeUrl: string;
  publicKey: string;
}

export function parseSentryDsn(dsn: string | undefined): ParsedDsn | null {
  if (!dsn) return null;
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/\//g, "");
    if (!url.username || !projectId) return null;
    return {
      envelopeUrl: `${url.protocol}//${url.host}/api/${projectId}/envelope/`,
      publicKey: url.username,
    };
  } catch {
    return null;
  }
}

export function reportError(
  error: Error & { digest?: string },
  context?: string,
): void {
  console.error(context ? `[${context}]` : "[error]", error);
  const parsed = parseSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
  if (!parsed || typeof fetch === "undefined") return;
  const eventId = crypto.randomUUID().replace(/-/g, "");
  const envelope = [
    JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() }),
    JSON.stringify({ type: "event" }),
    JSON.stringify({
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: "javascript",
      level: "error",
      logger: context || "mekfidel",
      exception: {
        values: [{ type: error.name || "Error", value: error.message }],
      },
      tags: {
        ...(error.digest ? { digest: error.digest } : {}),
        ...(typeof window !== "undefined"
          ? { path: window.location.pathname }
          : {}),
      },
    }),
  ].join("\n");
  // Fire-and-forget; reporting must never break the page.
  void fetch(parsed.envelopeUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-sentry-envelope",
      "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=mekfidel/1.0, sentry_key=${parsed.publicKey}`,
    },
    body: envelope,
    keepalive: true,
  }).catch(() => undefined);
}
