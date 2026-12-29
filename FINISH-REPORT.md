# Mekfidel — finishing report (29 December 2026, local only)

Mekfidel is a **CMS website**: the admin CMS is a first-class deliverable, not
just the storefront. This pass finished the rebuilt code locally so the whole
shop can be run from admin without touching code, and so a paused database
can never take the whole site down again.

**Nothing was deployed, pushed, or sent to anyone. No real credentials were
used, and void's Supabase account was not accessed by this work.** All changes
are local on branch `finish-mekfidel`, based on commit `dc57083`.

## Root cause of the production failure

Live check on 2026-12-29: the site shell/header/footer rendered, but every
content page (home, products, compatibility, contact, blog, FAQ,
privacy/terms/returns, services, about) showed "This page could not be
loaded", search returned nothing, tab titles were empty, and the header
phone/WhatsApp button pointed at the placeholder number `2348000000000`.

Cause, confirmed by void ("my supabase is inactive"):

1. **The Supabase project was paused/inactive** (Free tier projects pause
   after inactivity). It has since been restored via the dashboard by void:
   status Healthy, West EU (Ireland) `eu-west-1`, Free plan Nano, no
   upgrade/billing/settings changes.
2. **The code turned a database outage into a whole-site outage.** Public
   pages threw on any CMS/Supabase query error — including the root layout's
   `generateMetadata()`, which is why titles were empty — and the placeholder
   phone number was hardcoded in CTAs and seeded in database defaults.
3. Production was already running the rebuilt code (Vercel: commit `dc57083`,
   Oct 8, Ready; env var names present incl. `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` flagged
   "Needs Attention", `GROQ_API_KEY`, `GEMINI_API_KEY`/`GEMINI_MODEL`). The
   older audit note about production not being upgraded was stale; the real
   problem was the paused database plus non-resilient pages.

## What was done

### 1. Public pages degrade gracefully when Supabase is paused/down
- `src/lib/supabase/public.ts`: `safePublicQuery()` (timeout + error →
  fallback + `unavailable: true`; null data with no error stays a genuine
  not-found), `FALLBACK_SETTINGS`/`mergeSettings()`, and `publicSettings()`
  that **never throws**. Placeholder phone/WhatsApp in DB rows are normalised
  to null.
- Homepage, About, Privacy, Terms, Return Policy render static/settings
  fallback content with no throw. Product/blog detail pages distinguish
  outage (unavailable state) from genuine not-found (404). Catalogue, search,
  compatibility and featured products show a clear **"catalogue temporarily
  unavailable — order via WhatsApp"** state (`CatalogueUnavailable`) with
  retry, instead of a whole-page error. Services/categories fall back to
  static, claim-free content. FAQ defaults softened (no unverified
  genuine/warranty/repair-time claims). Sitemap serves static routes when
  Supabase is unconfigured/unreachable. Client Supabase constructor no longer
  throws when env vars are missing.
- Runtime smoke test (built app, no Supabase env vars — simulating a paused
  DB): `/`, `/products`, `/phone-screen-compatibility`, `/contact`, `/blog`,
  `/faq`, `/privacy`, `/terms`, `/return-policy`, `/services`, `/about`,
  `/search`, `/cart`, `/auth/login` all returned **200** with proper titles,
  no placeholder number, no "could not be loaded".

### 2. Placeholder number, titles, drawer/footer fixes
- `2348000000000` removed from every CTA and from fresh-install SQL defaults
  (`database.sql`, `supabase_sql_editor.sql`); it remains only as a blocklist
  entry in `src/lib/site/contact.ts`, in the migration that clears it from
  stored settings, and in tests. WhatsApp/phone CTAs **hide** until a real
  number is saved in Admin → Business settings. Nigerian local format
  (`0803…`) is normalised to `234803…`.
- Proper page titles/metadata for all public routes (route `layout.tsx`
  metadata for client routes; metadata on server pages; admin/auth are
  `noindex`).
- Cart drawer duplicate heading/close button removed. Footer spacing was
  already correct in current code (`© {year} {company}`); the live
  "©2026Mekfidel" was the old deployment rendering during the outage.

### 3. Order notifications (MKF-014)
- `src/lib/notifications/order-notifications.ts`: server-side alerts on
  successful checkout and admin order-status changes. Env-configured,
  graceful no-op channels: generic webhook (`ORDER_WEBHOOK_URL`, optional
  `ORDER_WEBHOOK_SECRET` HMAC header `x-mekfidel-signature: sha256=…`),
  Telegram (`TELEGRAM_BOT_TOKEN` + chat ID), Resend email via fetch
  (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`, destination email). Per-send
  timeout, `Promise.allSettled`, failures logged, **never fails or materially
  delays checkout**; idempotent checkout replays (`created: false`) do not
  re-notify.
- **Admin-editable destinations**: notification email and Telegram chat ID
  live in Admin → Business settings → Order notifications and override the
  env defaults. Tokens/keys stay in env vars only (security).
- Checkout receipt has a **"Confirm on WhatsApp"** deep link (shop number
  from settings; order reference, items, subtotal, delivery, total and
  payment method prefilled), shown only when a real number is configured.

### 4. Delivery + payment (MKF-015)
- Additive migration `supabase/migrations/20261229000000_delivery_payment.sql`:
  settings gain `delivery_zones` (JSON), `returns_window_days`,
  `delivery_areas`, `bank_transfer_details`, `notification_email`,
  `telegram_chat_id`; orders gain `subtotal`, `delivery_fee`,
  `delivery_fee_confirmed`, `delivery_zone`, `grand_total`, `payment_method`
  (existing orders backfilled). `create_checkout` is backward compatible
  (old bodies default to `pay_on_confirmation`), validates the payment
  method, and computes a **server-authoritative** delivery fee: exact state
  match (case-insensitive) → `"*"` nationwide fallback → otherwise fee is
  **unconfirmed, never silently zero**. Returns `created: true/false`.
- The migration also extends `execute_admin_preview()`'s settings allow-list
  with the new fields — manual admin saves and AI previews both execute
  through that function, so without this the new Business settings fields
  would have been rejected as "Unsupported field".
- Checkout UI: delivery fee by state/zone + grand total ("+ delivery" while
  unconfirmed), payment-method choice (**bank transfer / cash on delivery /
  pay on confirmation**) recorded on the order, confirm-before-fulfilment
  copy. Bank details are settings-driven only — none invented — and shown on
  the receipt only when configured and bank transfer is chosen. Admin orders
  detail shows subtotal, delivery zone/fee or "To confirm", payment method,
  grand total.

### 5. Policies (MKF-065)
Privacy/Terms/Returns are settings-driven (contacts, address, hours, returns
window, delivery areas, payment/delivery workflow, compatibility
confirmation before dispatch), zero placeholder text, and render from
fallback settings during a database outage. Substantive terms still need
void's confirmation (see decisions below).

### 6. Admin CMS QA (first-class deliverable)
- **Login flow**: proxy + admin layout verify the user and profile role
  (admin/editor), editors are restricted to content sections; login now
  shows a friendly "database may be paused — restore it in Supabase" error
  instead of a raw fetch failure. Forgot/reset password pages exist.
- **CMS editing**: sidebar covers Overview, AI assistant, Change history;
  Products, Categories, Brands, Screen compatibility, Orders, Customers,
  Sales overview; Homepage, About & page text, Menus & links, Footer,
  Services, Blog posts, Reviews, Questions & answers, Images & files, Icons;
  Search engine settings, Business settings, Team access. All saves go
  through the shared preview/apply/undo action engine with change history.
- **AI assistant**: preview → apply → undo flow present (Groq/Gemini,
  env-configured); new settings fields are in both the app-side allow-list
  and the database allow-list.
- **Media upload**: server upload/delete endpoints with restrictive storage
  policies (from the October audit work); media list now paginated.
- **Settings**: Business settings now includes Delivery & Payment and Order
  notifications sections — every new option is editable in admin; only
  secrets (tokens/keys) are env-only.
- **Dashboard shop-setup checklist** (new): shows what's still missing
  (WhatsApp/phone, delivery fees, bank details, order alerts, products)
  with links to the exact admin screens, and disappears when complete.
- **Pagination (MKF-032)**: server pagination already existed for products,
  orders, customers, blog, compatibility; client pagination added for FAQs,
  testimonials, uploaded icons and media. Remaining lists (brands,
  categories, footer, homepage sections, navigation, services, users) are
  owner-curated and bounded, and several depend on full-list
  reorder/grouping — pagination would break their editing model; documented
  in `docs/AUDIT-REMEDIATION.md`.
- **MKF-050** (mobile admin real-device check) remains pending — it needs a
  real Android device, which the local environment doesn't have.

### 7. Tests and docs
- New `tests/finishing.test.ts` (18 tests): placeholder rejection, Nigerian
  number normalisation, WhatsApp/tel/display links, order-confirmation
  message/link, delivery-zone parsing/quoting/totals, payment-method
  validation, notification no-op/signing/request shapes/failure handling,
  admin-settings override, `safePublicQuery` error/timeout/not-found
  semantics, `mergeSettings` placeholder stripping.
- `tests/database.test.ts` extended (+6 tests, PGlite, all migrations
  applied in order): exact-state zone fee, nationwide fallback, unconfirmed
  fee + payment default, invalid payment method rejected, idempotent replay
  `created: false`, admin saving new settings fields via
  `execute_admin_preview`.
- `.env.example` and README env table updated (placeholders only);
  `docs/AUDIT-REMEDIATION.md` updated honestly (MKF-014/015/032/050/065).

## Checks: baseline vs final

| Check | Baseline (before changes) | Final |
| --- | --- | --- |
| `npm ci` | 475 packages, Next 16.4.0 | — |
| `npm run lint -- --max-warnings 0` | Pass | **Pass** |
| `npm run typecheck` | Pass | **Pass** |
| `npm test` | 3 files, 18 tests pass | **4 files, 42 tests pass** |
| `npm run build` | Pass (incl. without Supabase env) | **Pass** |
| Runtime smoke, no Supabase env | n/a (live site erroring) | **14/14 routes 200, titles set, no placeholder** |

## Owner guide — running the shop from admin (no code)

Sign in at `/auth/login`, then:

- **WhatsApp / phone number**: Admin → Business settings → contact details.
  Until a real number is saved, WhatsApp/phone buttons stay hidden on the
  site (by design — no placeholder is ever shown).
- **Delivery fees**: Admin → Business settings → Delivery & Payment →
  Delivery zones (JSON list, e.g.
  `[{"name":"Lagos","states":["Lagos"],"fee":2500},{"name":"Nationwide","states":["*"],"fee":6000}]`).
  Empty = you confirm each delivery fee manually before fulfilment.
- **Payment details**: same section → Bank transfer details (bank name,
  account name, account number). Empty = share privately after confirming
  the order. Customers choose bank transfer / cash on delivery / pay on
  confirmation at checkout; you confirm availability, delivery and payment
  before dispatch.
- **Order alerts**: Admin → Business settings → Order notifications →
  notification email and/or Telegram chat ID. (The sending keys are set once
  in Vercel env vars — see below.)
- **Policies**: returns window and delivery areas in Business settings →
  Delivery & Payment; contacts/address/hours in the same page. Privacy,
  Terms and Return Policy pages update automatically.
- **Products**: Shop & orders → Products (Add a product from the dashboard).
  Categories, Brands and Screen compatibility sit next to it.
- **Orders/customers**: Shop & orders → Orders (move pending → confirmed →
  processing → ready → delivered, or cancel; stock is reserved and returned
  on cancellation), Customers, Sales overview.
- **Website content**: Homepage, About & page text, Menus & links, Footer,
  Services, Blog posts, Reviews, Questions & answers, Images & files, Icons.
- **AI assistant**: describe a change, review the preview, apply, and undo
  from Change history if needed.
- The dashboard **"Finish setting up your shop"** checklist tracks the
  essentials and links straight to each screen.

## Decisions and details void must supply

1. **Real WhatsApp number and phone number** (Admin → Business settings).
2. **Delivery zones and fees** — which states, what fee each, nationwide fee
   or manual confirmation (Business settings → Delivery & Payment).
3. **Payment account** — bank name / account name / account number to show
   after checkout, or keep sharing privately (leave empty).
4. **Returns window** confirmation (default 7 days) and **delivery areas**
   wording; confirm the policy terms as written.
5. **Notification channel** — email, Telegram, webhook, or none; destination
   email / Telegram chat ID in admin, keys in Vercel (below).
6. **Supabase**: project restored (Healthy, eu-west-1, Free Nano). Confirm
   tables/RLS/data look right, enable leaked-password protection if desired,
   and decide on pause prevention (below).
7. **Vercel env**: `SUPABASE_SERVICE_ROLE_KEY` was flagged "Needs Attention"
   — verify its value matches the restored project's service-role key (do not
   paste it anywhere public). Confirm `NEXT_PUBLIC_SUPABASE_URL` /
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` match the restored project.

## Env vars (Vercel → Project → Settings → Environment Variables)

Required: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY` (server only).
Optional: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SITE_NAME`,
`GROQ_API_KEY`, `GROQ_MODEL`, `GEMINI_API_KEY`, `GEMINI_MODEL` (AI assistant),
and order notifications: `ORDER_WEBHOOK_URL`, `ORDER_WEBHOOK_SECRET`,
`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `RESEND_API_KEY`,
`ORDER_NOTIFICATION_EMAIL`, `RESEND_FROM_EMAIL`. Destination email/chat ID
set in admin override the env values. See `.env.example` (placeholders only).

## Supabase reactivation (done) and preventing future pauses

Reactivation steps (already completed by void): Supabase dashboard → project
→ Restore/Unpause → wait until status is Healthy → verify tables, RLS
policies and data in Table Editor → check Vercel env vars match the project
URL/keys → redeploy → verify the live site.

Free-tier projects pause after a period of inactivity. Legitimate ways to
avoid a repeat, without violating Supabase terms:

- **Real usage is the intended keep-alive**: admin logins, product edits and
  customer orders all count as activity. A shop that trades won't pause.
- **Monitoring**: an uptime monitor (e.g. UptimeRobot/Better Stack) hitting
  the public site alerts you early if anything breaks; note a plain HTTP
  ping of the website may not count as database activity.
- **Paid tier**: Supabase Pro removes pausing entirely and is the reliable
  option once the shop earns; weigh it against revenue.
- Do **not** run fake-activity scripts purely to evade pausing — that can
  breach Supabase's terms. The fallback work in this pass means even if it
  pauses again, visitors see the shop and a WhatsApp ordering path instead
  of error pages.

## Deploy steps (when void approves — not done yet)

1. Apply migrations to the restored Supabase project in filename order
   (Supabase SQL editor or CLI). The two October migrations are already
   applied; the new one is
   `supabase/migrations/20261229000000_delivery_payment.sql`. It is additive
   and backward compatible, clears the stored placeholder number, and is
   safe to run once (guarded with `if not exists` / `create or replace`).
2. Verify Vercel env vars (above), especially `SUPABASE_SERVICE_ROLE_KEY`.
3. Push branch `finish-mekfidel` and deploy to production on Vercel (or
   merge to the production branch). Production already runs `dc57083`; this
   upgrades it in place.
4. Post-deploy verification: home, products, compatibility, contact, blog,
   FAQ, privacy/terms/returns, services, about all render with titles; no
   placeholder number anywhere; admin login works; save Business settings
   (WhatsApp, delivery zones, bank details, notification destinations) and
   confirm they persist; place a test order end-to-end (delivery fee,
   payment method, receipt WhatsApp link, notification arrives, stock
   reserved); move the order through its statuses; check the AI assistant
   preview/apply/undo; real-Android check of admin tables (MKF-050).
5. Fill in the business decisions above, then announce the shop.

## Explicit non-actions

Nothing was deployed or pushed. Nobody was contacted. No real credentials
were used or printed; `.env.example` contains placeholders only. Void's
Supabase account was not accessed by this work. The audit clone at
`~/workspace/github-audit/repos/Mekfidel` was left untouched.
