import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
} as const;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Read a JSON body with a hard size cap. Throws ApiError(413/400). */
export async function readJsonBody(
  request: Request,
  maxBytes = 256 * 1024,
): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new ApiError("Request is too large", 413);
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes)
    throw new ApiError("Request is too large", 413);
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Invalid JSON", 400);
  }
}

export function apiErrorResponse(error: unknown, fallback = "Request failed") {
  if (error instanceof ApiError)
    return NextResponse.json({ error: error.message }, { status: error.status });
  const message = error instanceof Error ? error.message : "";
  if (message === "Unauthorized")
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (message === "Forbidden")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  // Never echo raw database/provider errors to clients.
  console.error("API request failed", error instanceof Error ? error.name : "unknown");
  return NextResponse.json({ error: fallback }, { status: 500 });
}

/** Vercel supplies this header; do not trust user-controlled forwarding chains. */
export function clientIp(request: Request): string {
  return (
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

/** Rate-limit keys are HMAC-style digests so request_limits never stores raw IPs/emails/phones. */
export function hashedLimitKey(scope: string, identity: string): string {
  return createHash("sha256")
    .update(`${process.env.SUPABASE_SERVICE_ROLE_KEY || "mekfidel"}:${scope}:${identity}`)
    .digest("hex");
}

export async function consumeLimit(
  db: SupabaseClient,
  scope: string,
  identity: string,
  limit: number,
  seconds: number,
): Promise<boolean> {
  const { data, error } = await db.rpc("consume_request_limit", {
    p_key: hashedLimitKey(scope, identity),
    p_limit: limit,
    p_seconds: seconds,
  });
  if (error) throw new ApiError("Service is temporarily unavailable", 503);
  return Boolean(data);
}

export function tooManyRequests(retryAfterSeconds: number, message = "Too many requests. Please wait a few minutes.") {
  return NextResponse.json(
    { error: message },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}

/** Cron endpoints require CRON_SECRET (Bearer or x-cron-secret). Unset = disabled. */
export function requireCronSecret(request: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret)
    return NextResponse.json(
      { error: "Cron is not configured" },
      { status: 503 },
    );
  const presented =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    request.headers.get("x-cron-secret") ||
    "";
  const a = Buffer.from(presented);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return null;
}

/**
 * Optional Cloudflare Turnstile verification. Disabled unless
 * TURNSTILE_SECRET_KEY is set; when set, a valid token is required.
 */
export async function verifyTurnstile(
  token: string | undefined,
  ip: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({
      secret,
      response: token,
      remoteip: ip,
    });
    const response = await fetchImpl(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch {
    return false;
  }
}
