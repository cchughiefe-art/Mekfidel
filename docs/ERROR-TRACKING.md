# Error tracking, CSP promotion, and dependency notes

## Error tracking (env-optional, no SDK dependency)

`src/lib/site/error-reporting.ts` sends errors to Sentry's envelope endpoint
with a plain `fetch` when `NEXT_PUBLIC_SENTRY_DSN` is set, and is a
console-only no-op otherwise. It is wired into:

- `src/instrumentation.ts` (`onRequestError`) — unhandled server errors.
- `src/app/error.tsx`, `src/app/global-error.tsx`,
  `src/app/products/error.tsx` — client/render errors.

Only the error name/message, Next digest, and path are sent — no customer
data, form contents, or headers.

To enable:

1. Create a (free-tier) Sentry project for a JavaScript/Next.js app.
2. In Vercel → Project → Settings → Environment Variables, add
   `NEXT_PUBLIC_SENTRY_DSN` with the project's DSN (Production; Preview
   optional). Add the same line to local `.env.local` if wanted.
3. Redeploy, then trigger a test error and confirm it arrives in Sentry.
4. Set a Sentry alert rule (e.g. email on new issue) so failures are seen.

Also point an uptime monitor at `/api/health`: it now pings the database
and returns `503`/`degraded` when Supabase is unreachable or unconfigured,
so a free-tier pause alerts instead of staying green.

## CSP report-only → enforcing

`next.config.ts` sends `Content-Security-Policy-Report-Only`. Browsers
report violations but block nothing. To promote:

1. Run report-only for ~2 weeks of real traffic. Optionally add a
   `report-uri`/`report-to` endpoint to collect reports centrally;
   without one, violations only appear in visitors' consoles.
2. Fix any legitimate blocked sources (new embeds, image hosts, etc.).
3. Rename the header key to `Content-Security-Policy` and redeploy.
4. `'unsafe-inline'` for scripts/styles is required by Next.js without a
   nonce. Removing it needs the proxy-nonce setup from the Next.js CSP
   guide (`node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md`)
   and makes pages dynamic — weigh that against ISR caching first.

## Removed dependencies

`framer-motion`, `zustand`, and `date-fns` were declared but imported
nowhere in `src/` or `tests/`; they were removed from `package.json` only.
`package-lock.json` was intentionally not regenerated in the fix branch
(no registry access); run `npm install` once after merging so the lockfile
drops them, and commit that.
