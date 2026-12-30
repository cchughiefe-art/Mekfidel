-- Read-only verification after applying supabase/migrations in order.
-- Run in the Supabase SQL Editor; every query should return the noted result.

-- 1. Private settings columns must NOT be selectable by browser roles.
--    Expect: only public columns listed; bank_transfer_details,
--    notification_email and telegram_chat_id absent for anon/authenticated.
select grantee, column_name
from information_schema.column_privileges
where table_schema = 'public' and table_name = 'settings'
  and privilege_type = 'SELECT'
  and grantee in ('anon', 'authenticated', 'public')
order by grantee, column_name;

-- 2. Sensitive-table policies must be administrator-only (plus public
--    settings read and own-profile read). Expect no editor-wide access.
select tablename, policyname, roles, cmd, qual
from pg_policies
where schemaname = 'public'
  and tablename in ('orders', 'order_items', 'customers', 'profiles', 'settings')
order by tablename, policyname;

-- 3. Payment/delivery columns and constraints on orders.
select column_name, data_type, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'orders'
  and column_name in (
    'payment_status', 'amount_paid', 'confirmed_delivery_fee',
    'reservation_expires_at', 'payment_updated_at')
order by column_name;

select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.orders'::regclass
  and conname like 'orders_%_check'
order by conname;

-- 4. Settings singleton: expect exactly one row and the unique index.
select count(*) as settings_rows from public.settings;
select indexname from pg_indexes
where schemaname = 'public' and tablename = 'settings'
  and indexname = 'settings_singleton_idx';

-- 5. Outbox + newsletter double opt-in tables/columns exist, RLS enabled.
select relname, relrowsecurity
from pg_class
where relnamespace = 'public'::regnamespace
  and relname in ('notification_outbox', 'newsletter_subscribers',
                  'request_limits');

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'newsletter_subscribers'
order by column_name;

-- 6. Service-role-only functions: anon/authenticated must have no EXECUTE.
select routine_name, grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public'
  and routine_name in (
    'create_checkout', 'update_order_payment', 'expire_pending_orders',
    'prune_ai_change_requests', 'execute_admin_preview',
    'consume_request_limit', 'increment_product_views',
    'increment_blog_views')
order by routine_name, grantee;

-- 7. Order state sanity: no confirmed-or-later order with unconfirmed
--    delivery, no delivered unpaid non-COD order. Expect zero rows each.
select id, status from public.orders
where status in ('confirmed', 'processing', 'ready', 'delivered')
  and not delivery_fee_confirmed
  and confirmed_delivery_fee is null;

select id, status, payment_method, payment_status from public.orders
where status = 'delivered'
  and payment_status <> 'paid'
  and payment_method <> 'cash_on_delivery';

-- 8. pg_cron jobs (only when the extension is enabled; error/empty is
--    fine if the cron API routes are scheduled instead).
-- select jobname, schedule, command from cron.job
-- where jobname like 'mekfidel-%';
