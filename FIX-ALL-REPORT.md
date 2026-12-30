# Mekfidel — Fix-All Audit + Enterprise Design Report (2026-12-30)

Branch `fix-all-audit` from production `717b744` (revert-redesign). Local only:
nothing pushed, deployed, or applied to the live DB/admin. Old design structure
kept; enterprise elevation is a separate final commit.

## Checks (integrated tree)
- `eslint --max-warnings 0` PASS · `tsc --noEmit` PASS
- Tests **77/77 PASS** (was 43; +34 new: DB payment gates/expiry/COD/private
  grants, backend units, frontend SEO/a11y helpers, admin AI diff)
- `next build` PASS (62 pages, ISR 5m public routes, sitemap 1h)
- Smoke `next start`: home/products/services/faq/contact/blog/about/cart/
  search/compatibility 200; `/checkout` 307→`/cart`

## Fixed, mapped to audit findings

### Security / DB / commerce (backend)
- **H1 private settings leak**: public queries select explicit public columns
  only (`src/lib/site/settings-columns.ts`); migration column grants block
  anon/authenticated reads of `bank_transfer_details`, `notification_email`,
  `telegram_chat_id`; admin reads/writes them via admin-only
  `GET/PATCH /api/admin/private-settings`; bank details returned only in the
  order-creation response for bank-transfer orders; removed from admin-action
  and AI allowlists.
- **H4 payment/delivery**: migration adds `payment_status`
  (unpaid/partial/paid/refunded), `amount_paid`, `confirmed_delivery_fee`,
  `reservation_expires_at`, `payment_updated_at` + backfills;
  `update_order_payment` RPC recomputes totals; `PATCH /api/orders/[id]`
  accepts payment fields; gates: confirmed→delivered requires confirmed
  delivery fee, delivered requires paid (COD exception, record amount after).
  Admin orders UI edits payment/fee, shows balance due; analytics paid-based.
- **H3 stock DoS**: 48h reservation TTL, `expire_pending_orders()` +
  `POST /api/cron/expire-orders` (CRON_SECRET) + pg_cron if available;
  checkout limits 5/IP/10min + per-email/phone, 50 lines/200 units caps,
  honeypot, env-optional Turnstile (disabled by default).
- **H2 SQL drift**: bootstrap/repair SQL admin-only for orders/customers/
  settings/profiles, `is_cms_administrator()`, search_path fixed, legacy SQL
  archived with warnings, canonical migrations documented,
  `docs/DB-VERIFICATION.sql`. Settings singleton index, delivery-zone
  duplicate rejection + deterministic match, repeat-customer refresh,
  active-product price>0 trigger, Nigerian-state validation.
- **H5 admin**: TOTP MFA login challenge + enrolment UI, typed CONFIRM for
  bank/notification/role changes, `docs/ADMIN-SECURITY.md` dashboard steps.
- **M1/M11 public GETs/search**: explicit columns, limit 200, cache headers,
  generic errors, body caps, inactive nested cards filtered, search rate limit.
- **M2 upload**: editors can't delete or use logos/products buckets, per-user
  rate limit, filename sanitise, image dimension cap 8000px/40MP, fuller
  delete reference scan. PDF kept (residual risk, see below).
- **M3 newsletter**: IP+email limits, hashed keys, double opt-in +
  confirm/unsubscribe endpoints.
- **M4/M5 notifications**: outbox table per channel, immediate attempt +
  exponential-backoff retries via `POST /api/cron/notifications`, event
  id/timestamp, Resend idempotency key, webhook requires secret+https+public
  host (unsigned never sent), notify only on actual status change incl.
  admin-action/AI paths.
- **M8/M10/L1-L9**: bulk cap 200, bounded concurrency, snapshot redaction
  (changed fields only, private/PII stripped), 180d retention prune, services
  `[id]` via audited manualAction, proxy covers admin/orders/ai-cms + Origin
  check on cookie mutations, settings format validation, AI context drops
  names, safeUrl, cart dedupe/caps/persisted idempotency key, view counters
  via rate-limited `POST /api/views` (direct RPC revoked).

### CMS / admin / AI
- AI preview before→after diff (JSON pretty-print, delete snapshot), 1h
  expiry enforced UI+API, real discard (`discarded` status added in
  migration), admin-wide paginated history, failed/discarded states labelled.
- Settings: validation, stale-tab guard, dirty-only save, load-error blocks
  save; SEO validation/checklist accuracy; bounded admin lists, icons SVG
  lazy-load, media storage pagination, search debounce, labels, table
  scope/min-w/focusable wrappers, media touch/focus actions 40px targets.

### Frontend / SEO / a11y / reliability
- Live defects: footer consistent + categories from CMS (slug match),
  Quick Links populated, contact phone/email/WhatsApp SSR cards, checkout/
  terms/FAQ copy honest (delivery confirmed, no payment until agreed),
  services/about dedupe, blog slug humanised + cover fallback + brand title,
  search input + no flash, policy spacing + effective date 30 Dec 2026,
  filter empty-state copy, `/checkout`→`/cart`, FAQ wholesale fix.
- Perf: ISR revalidate=300 public pages, sitemap cached/bounded/honest
  lastmod, fetch timeouts, debounce+keepPreviousData, skeletons, dynamic
  imports, unused deps removed (framer-motion/zustand/date-fns — run
  `npm install` once to refresh lockfile), Inter trimmed, image host pinned.
- SEO: canonicals, OG image/types, noindex cart/search, JSON-LD structured
  address/openingHours/WebSite/Product/FAQ/Breadcrumb/Article.
- A11y: labels, skip link, contrast fixes, reduced-motion, focus-visible,
  single h1, nav labels, sticky-bar/WhatsApp collision fixed.
- Reliability: CSP report-only + HSTS, X-Powered-By off, DB-aware
  `/api/health` (503 degraded when DB unreachable — monitor will alert on
  Supabase pause), dependency-free Sentry hook (`NEXT_PUBLIC_SENTRY_DSN`),
  global/products error boundaries, CI on all branches, dead code removed,
  `no-explicit-any: error`, `noUnusedLocals`.

## Enterprise design elevation (separate commit `ccb9175`)
Within old identity/layout, blue main / red accent / white:
- Tokens: blue 50–950 (primary #2563eb→navy #060f24), red accent sparing,
  shadows card/hover/lift/header/cta, radius 12/20px, ease-out.
- Type: Inter display 56/40 tight, section 30→36, lead 18/1.65, eyebrow
  12px 0.14em uppercase + red rule, tabular-nums prices, balanced headings.
- Spacing: sections 64→96px, card padding 16–24, 44–52px touch targets.
- Header navy topbar (phone/hours/Alaba address), red-dot logo, active nav
  pill+red underline, red cart badge; footer gradient rule, icon contact rows.
- Hero: navy→blue gradient + blueprint grid + red glow, search bar →
  `/search`, compatibility entry, frosted truthful trust chips.
- New Why Mekfidel + How ordering works (delivery by size/quantity/location,
  no delivery payment until agreed). No invented stats/testimonials.
- Product cards square imagery, red Sale badge, stock line, tabular price;
  products sticky toolbar/filters; detail gallery/specs/related via card;
  unverified claims removed (warranty/dispatch) → truthful Before-you-order.
- Cart/checkout 3-step indicator, payment selectable cards, amber
  do-not-transfer notice; blog article typography; admin slate shell, navy
  sidebar red active, dashboard gradient hero. Sparse grids centre premium.

## Migration apply order (deploy-time, NOT done here)
1. Apply `supabase/migrations/` in filename order ending
   `20261230000000_fix_all_audit.sql` BEFORE deploying this code; deploy
   admin UI together (private-settings contract). Backfills included;
   pending orders get fresh 48h grace; settings duplicates deduped.
2. Verify with `docs/DB-VERIFICATION.sql`.
3. Set `CRON_SECRET`; schedule `/api/cron/expire-orders` hourly and
   `/api/cron/notifications` every few minutes (Vercel Cron) — or pg_cron
   jobs created by migration if extension enabled.
4. Optional env: `NEXT_PUBLIC_SENTRY_DSN`, Turnstile keys + frontend widget
   to enable CAPTCHA. Run `npm install` once (lockfile dep removal).
5. Supabase dashboard: enable MFA + leaked-password protection, disable
   public sign-up (docs/ADMIN-SECURITY.md).

## Owner actions remaining (cannot fix in code)
- Load real catalogue PDF (model-number-only flagged, not guessed), remove
  test product, populate compatibility data, real product photos.
- Bank transfer details values; displayed email decision (domain when client
  pays; Resend verified domain then), Telegram bot for second alert channel.
- Verify testimonials genuine; Supabase plan/keep-alive decision (free-tier
  pause still kills checkout/admin; health check now alerts).
- CSP promotion after ~2 weeks report-only review; PDF upload malware risk
  accepted or disable; webhook DNS-rebinding residual (signature primary).

## Commits
Backend dbbf463/dbe5922/4310cde/fdbb0ff · Frontend 66281a4/706145f/d977f9e ·
Admin ee2aff0/86c465b/a65eae1/508c791/df906ed · Merges 3a6dea5/7701f84 ·
Integration 409e652 · Enterprise design ccb9175.
Diff vs production 717b744: 179 files, +9,638/−3,271 (incl. design commit).
