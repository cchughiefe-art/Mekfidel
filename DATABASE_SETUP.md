# Mekfidel Supabase Database Setup

## Canonical path: `supabase/migrations/`

All schema, RLS, grant and function changes live in
`supabase/migrations/`, applied **in filename order**:

1. `20261008075452_transactional_admin_orders.sql`
2. `20261008140136_secure_internal_triggers_and_business_copy.sql`
3. `20261229000000_delivery_payment.sql`
4. `20261230000000_fix_all_audit.sql`

For a brand-new project only, run the legacy bootstrap
`supabase_sql_editor.sql` once first (it creates the base tables), then
apply every migration above in order. `database.sql` and everything under
`sql/` are archived historical references — do not apply them to
production, and do not re-run the bootstrap on a migrated database to
"repair" policies; migrations own RLS, column grants and functions.

Apply migrations through the Supabase SQL Editor (paste the file, run,
wait for success) or the Supabase CLI (`supabase db push`) if the project
is linked. Deploy matching application code **after** its migration:
in particular `20261230000000_fix_all_audit.sql` must land before code
that reads private settings through `/api/admin/private-settings`,
records payment fields, or relies on the notification outbox — and the
admin UI that uses those contracts must deploy together with it, because
browser clients can no longer read `bank_transfer_details`,
`notification_email` or `telegram_chat_id` from `settings` directly
(column grants; public columns only).

## Verify

Run `docs/DB-VERIFICATION.sql` in the SQL Editor after migrating. It
checks, read-only: settings column grants for `anon`/`authenticated`,
RLS policies on orders/customers/settings/profiles, payment columns and
constraints, the settings singleton index, outbox/newsletter tables,
function execute grants, and pg_cron jobs when present.

## Scheduled jobs

- Pending-order reservation expiry (48h) and AI-request pruning (180d):
  scheduled with pg_cron by the fix-all migration when the extension is
  enabled; otherwise call `POST /api/cron/expire-orders` hourly.
- Notification outbox retries: `POST /api/cron/notifications` every few
  minutes (needs app secrets, so it cannot run inside Postgres).
- Both cron routes require `CRON_SECRET` as a Bearer token. Vercel Cron
  `GET` invocations with the same header are also accepted.

## Required Vercel variables

See `.env.example`. Never prefix the service-role key, cron secret,
Turnstile secret or notification tokens with `NEXT_PUBLIC_`.
