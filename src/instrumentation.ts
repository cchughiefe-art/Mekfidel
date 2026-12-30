import { reportError } from "@/lib/site/error-reporting";

/**
 * Server error hook (Next instrumentation). Reports unhandled server
 * errors to Sentry when NEXT_PUBLIC_SENTRY_DSN is set; otherwise logs.
 * See docs/ERROR-TRACKING.md.
 */
export function register() {
  // No startup work needed; onRequestError below is the hook that matters.
}

export function onRequestError(
  error: Error & { digest?: string },
  request: { path?: string },
) {
  reportError(error, `server:${request.path || "unknown"}`);
}
