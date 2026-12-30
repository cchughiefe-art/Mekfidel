-- Fix-all audit (2026-12-30), backend/DB workstream.
-- Additive and idempotent where possible. Apply AFTER
-- 20261008075452, 20261008140136 and 20261229000000, BEFORE deploying the
-- matching code (private settings, payment fields, outbox, cron routes).
--
-- Private settings choice: column grants, not a private table. The three
-- private columns stay on settings (no data move, service-role code paths
-- unchanged) but anon/authenticated lose table-level SELECT and regain
-- SELECT only on the explicit public column list below, which mirrors
-- src/lib/site/settings-columns.ts. Admins read/write private fields only
-- through GET/PATCH /api/admin/private-settings (service role, admin-only);
-- bank details reach a customer only in their own order-creation response.

-- ---------------------------------------------------------------- helpers
create or replace function public.is_cms_administrator()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;
create or replace function public.is_project_admin()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$ select public.is_cms_administrator() $$;
-- Legacy name: CMS editors are included. Never use it for orders, customers,
-- settings or profiles; those require is_cms_administrator().
create or replace function public.is_cms_admin()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role in ('admin','editor')) $$;
revoke all on function public.is_cms_administrator(), public.is_project_admin(), public.is_cms_admin() from public;
grant execute on function public.is_cms_administrator(), public.is_project_admin(), public.is_cms_admin()
  to anon, authenticated, service_role;

-- ------------------------------------------------- payment / delivery cols
alter table public.orders
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists amount_paid numeric(12,2) not null default 0,
  add column if not exists confirmed_delivery_fee numeric(12,2),
  add column if not exists reservation_expires_at timestamptz,
  add column if not exists payment_updated_at timestamptz;

alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('unpaid','partial','paid','refunded'));
alter table public.orders drop constraint if exists orders_amount_paid_check;
alter table public.orders add constraint orders_amount_paid_check
  check (amount_paid >= 0);
alter table public.orders drop constraint if exists orders_confirmed_delivery_fee_check;
alter table public.orders add constraint orders_confirmed_delivery_fee_check
  check (confirmed_delivery_fee is null or confirmed_delivery_fee >= 0);

-- Backfill: confirmed zone fees become the confirmed fee; delivered orders
-- are treated as paid in full (cash/bank collected by delivery); existing
-- pending orders get a fresh 48h reservation grace period from migration
-- time so the first expiry run cannot cancel long-standing orders en masse.
update public.orders
   set confirmed_delivery_fee = delivery_fee
 where delivery_fee_confirmed and confirmed_delivery_fee is null;
update public.orders
   set amount_paid = coalesce(grand_total, total),
       payment_status = 'paid',
       payment_updated_at = coalesce(payment_updated_at, now())
 where status = 'delivered' and payment_status = 'unpaid' and amount_paid = 0;
update public.orders
   set reservation_expires_at = now() + interval '48 hours'
 where status = 'pending' and reservation_expires_at is null;

create index if not exists orders_reservation_expiry_idx
  on public.orders (reservation_expires_at) where status = 'pending';

-- ------------------------------------------------------- settings singleton
-- Keep the most recently updated row if duplicates somehow exist.
delete from public.settings
 where id in (
   select id from (
     select id, row_number() over (
       order by updated_at desc nulls last, id desc) as rn
     from public.settings) ranked
   where rn > 1);
create unique index if not exists settings_singleton_idx
  on public.settings ((true));

-- ------------------------------------------- private settings column grants
revoke select on public.settings from public, anon, authenticated;
grant select (
  id, company_name, logo, phone, whatsapp, email, address, business_hours,
  social_media, homepage_hero_title, homepage_hero_subtitle, hero_banner,
  about_text, footer_text, seo_title, seo_description, seo_keywords,
  google_maps_embed, delivery_zones, returns_window_days, delivery_areas,
  updated_at
) on public.settings to anon, authenticated;
revoke insert, update, delete on public.settings from public, anon, authenticated;

-- -------------------------------------- admin-only RLS for sensitive tables
do $$declare policy record;begin
 for policy in select schemaname, tablename, policyname from pg_policies
  where schemaname = 'public'
    and tablename in ('orders','order_items','customers','profiles','settings') loop
  execute format('drop policy %I on public.%I', policy.policyname, policy.tablename);
 end loop;
end $$;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.customers enable row level security;
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
create policy "Administrator orders" on public.orders
  for all to authenticated
  using (public.is_cms_administrator()) with check (public.is_cms_administrator());
create policy "Administrator order items" on public.order_items
  for select to authenticated using (public.is_cms_administrator());
create policy "Administrator customers" on public.customers
  for all to authenticated
  using (public.is_cms_administrator()) with check (public.is_cms_administrator());
create policy "Read own profile" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "Administrator profiles" on public.profiles
  for select to authenticated using (public.is_cms_administrator());
create policy "Public settings" on public.settings
  for select to anon, authenticated using (true);
create policy "Administrator settings" on public.settings
  for all to authenticated
  using (public.is_cms_administrator()) with check (public.is_cms_administrator());
revoke insert, update, delete on public.orders, public.order_items,
  public.customers, public.profiles from public, anon, authenticated;

-- ------------------------------------------------------------ order guard
-- Sequence + delivery/payment gates. Confirmed-or-later requires a
-- confirmed delivery fee (zone fee at checkout, or an admin-recorded
-- confirmed_delivery_fee, which may be 0 for pickup/free delivery).
-- Delivered additionally requires payment_status='paid', except cash on
-- delivery where cash is collected at the door (admin records amount_paid
-- afterwards via update_order_payment, which allows delivered orders).
create or replace function public.guard_order_status()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status is not distinct from old.status then return new; end if;
  if old.status in ('delivered','cancelled') then
    raise exception 'Completed orders cannot change status';
  end if;
  if new.status <> 'cancelled' and not (
    (old.status='pending' and new.status='confirmed') or
    (old.status='confirmed' and new.status='processing') or
    (old.status='processing' and new.status='ready') or
    (old.status='ready' and new.status='delivered')
  ) then raise exception 'Move the order to the next step or cancel it'; end if;
  if new.status in ('confirmed','processing','ready','delivered')
     and not (coalesce(new.delivery_fee_confirmed,false)
              or new.confirmed_delivery_fee is not null) then
    raise exception 'Confirm the delivery fee before confirming this order';
  end if;
  if new.status = 'delivered'
     and coalesce(new.payment_status,'unpaid') <> 'paid'
     and coalesce(new.payment_method,'') <> 'cash_on_delivery' then
    raise exception 'Record full payment before marking this order delivered';
  end if;
  if new.status = 'cancelled' and old.inventory_reserved then
    update products p set stock = p.stock + i.quantity from
      (select product_id, sum(quantity)::int quantity from order_items
        where order_id = old.id and stock_reserved group by product_id) i
      where p.id = i.product_id;
    new.inventory_reserved = false;
  end if;
  if new.status <> 'pending' then
    new.reservation_expires_at = null;
  end if;
  return new;
end $$;
drop trigger if exists guard_order_status on public.orders;
create trigger guard_order_status before update of status on public.orders
  for each row execute function public.guard_order_status();
revoke all on function public.guard_order_status() from public, anon, authenticated;

-- ------------------------------------------------------- payment update RPC
-- The only supported way to change payment/delivery money fields.
-- Recomputes grand_total/total from subtotal + confirmed (or zone) fee and
-- derives/validates payment_status against amount_paid.
create or replace function public.update_order_payment(
  p_id uuid,
  p_amount_paid numeric default null,
  p_payment_status text default null,
  p_confirmed_delivery_fee numeric default null,
  p_delivery_fee_confirmed boolean default null
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o orders;
  v_fee numeric;
  v_grand numeric;
  v_amount numeric;
  v_status text;
begin
  select * into o from orders where id = p_id for update;
  if not found then raise exception 'Order not found'; end if;
  if p_amount_paid is not null and p_amount_paid < 0 then
    raise exception 'Amount paid cannot be negative';
  end if;
  if p_confirmed_delivery_fee is not null and p_confirmed_delivery_fee < 0 then
    raise exception 'Confirmed delivery fee cannot be negative';
  end if;
  if p_payment_status is not null
     and p_payment_status not in ('unpaid','partial','paid','refunded') then
    raise exception 'Invalid payment status';
  end if;
  if o.status = 'cancelled'
     and coalesce(p_payment_status, o.payment_status) <> 'refunded' then
    raise exception 'Cancelled orders can only be marked refunded';
  end if;

  if p_confirmed_delivery_fee is not null then
    o.confirmed_delivery_fee := round(p_confirmed_delivery_fee, 2);
    o.delivery_fee := o.confirmed_delivery_fee;
    o.delivery_fee_confirmed := true;
  elsif p_delivery_fee_confirmed is true then
    o.confirmed_delivery_fee := coalesce(o.confirmed_delivery_fee, o.delivery_fee, 0);
    o.delivery_fee := o.confirmed_delivery_fee;
    o.delivery_fee_confirmed := true;
  elsif p_delivery_fee_confirmed is false then
    if o.status in ('confirmed','processing','ready','delivered') then
      raise exception 'Delivery fee is already confirmed for this order stage';
    end if;
    o.confirmed_delivery_fee := null;
    o.delivery_fee_confirmed := false;
  end if;

  v_fee := coalesce(o.confirmed_delivery_fee, o.delivery_fee, 0);
  v_grand := round(coalesce(o.subtotal, o.grand_total - coalesce(o.delivery_fee,0), o.total, 0) + v_fee, 2);
  v_amount := round(coalesce(p_amount_paid, o.amount_paid, 0), 2);

  if p_payment_status = 'refunded' then
    v_status := 'refunded';
  elsif p_payment_status is not null then
    if p_payment_status = 'paid' and v_amount < v_grand then
      raise exception 'Amount paid is less than the order total';
    end if;
    if p_payment_status = 'partial' and not (v_amount > 0 and v_amount < v_grand) then
      raise exception 'Partial payment must be between zero and the order total';
    end if;
    if p_payment_status = 'unpaid' and v_amount <> 0 then
      raise exception 'Unpaid orders must have zero amount paid';
    end if;
    v_status := p_payment_status;
  elsif o.payment_status = 'refunded' and p_amount_paid is null then
    v_status := 'refunded';
  elsif v_amount <= 0 then
    v_status := 'unpaid';
  elsif v_amount < v_grand then
    v_status := 'partial';
  else
    v_status := 'paid';
  end if;

  update orders set
    confirmed_delivery_fee = o.confirmed_delivery_fee,
    delivery_fee = o.delivery_fee,
    delivery_fee_confirmed = o.delivery_fee_confirmed,
    grand_total = v_grand,
    total = v_grand,
    amount_paid = v_amount,
    payment_status = v_status,
    payment_updated_at = now()
  where id = p_id
  returning * into o;

  return jsonb_build_object(
    'id', o.id, 'status', o.status, 'subtotal', o.subtotal,
    'delivery_fee', o.delivery_fee,
    'delivery_fee_confirmed', o.delivery_fee_confirmed,
    'confirmed_delivery_fee', o.confirmed_delivery_fee,
    'delivery_zone', o.delivery_zone,
    'grand_total', o.grand_total, 'total', o.total,
    'payment_method', o.payment_method,
    'payment_status', o.payment_status, 'amount_paid', o.amount_paid,
    'payment_updated_at', o.payment_updated_at,
    'reservation_expires_at', o.reservation_expires_at);
end $$;
revoke all on function public.update_order_payment(uuid,numeric,text,numeric,boolean)
  from public, anon, authenticated;
grant execute on function public.update_order_payment(uuid,numeric,text,numeric,boolean)
  to service_role;

-- --------------------------------------------------------- reservation TTL
create or replace function public.expire_pending_orders()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare expired integer;
begin
  -- The guard trigger restores reserved stock on cancellation.
  update orders set status = 'cancelled'
   where status = 'pending'
     and reservation_expires_at is not null
     and reservation_expires_at < now();
  get diagnostics expired = row_count;
  return expired;
end $$;
revoke all on function public.expire_pending_orders() from public, anon, authenticated;
grant execute on function public.expire_pending_orders() to service_role;

create or replace function public.prune_ai_change_requests()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare pruned integer;
begin
  delete from ai_change_requests where created_at < now() - interval '180 days';
  get diagnostics pruned = row_count;
  return pruned;
end $$;
revoke all on function public.prune_ai_change_requests() from public, anon, authenticated;
grant execute on function public.prune_ai_change_requests() to service_role;

-- pg_cron is optional on Supabase; schedule only when the extension exists.
-- Notification retries need app secrets, so they run via the cron API route.
do $$begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job
     where jobname in ('mekfidel-expire-pending-orders','mekfidel-prune-ai-requests');
    perform cron.schedule('mekfidel-expire-pending-orders', '17 * * * *',
      'select public.expire_pending_orders()');
    perform cron.schedule('mekfidel-prune-ai-requests', '23 3 * * *',
      'select public.prune_ai_change_requests()');
  end if;
exception when others then
  raise notice 'pg_cron scheduling skipped: %', sqlerrm;
end $$;

-- ------------------------------------------------------- notification outbox
create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique,
  order_id uuid references public.orders(id) on delete set null,
  channel text not null check (channel in ('webhook','telegram','email')),
  payload jsonb not null,
  status text not null default 'pending'
    check (status in ('pending','sending','sent','failed')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists notification_outbox_due_idx
  on public.notification_outbox (status, next_attempt_at);
alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from public, anon, authenticated;
grant all on public.notification_outbox to service_role;

-- ------------------------------------------------- newsletter double opt-in
alter table public.newsletter_subscribers
  add column if not exists status text not null default 'pending',
  add column if not exists confirm_token_hash text,
  add column if not exists confirm_expires_at timestamptz,
  add column if not exists unsubscribe_token_hash text,
  add column if not exists confirmed_at timestamptz,
  add column if not exists unsubscribed_at timestamptz;
alter table public.newsletter_subscribers
  drop constraint if exists newsletter_subscribers_status_check;
alter table public.newsletter_subscribers
  add constraint newsletter_subscribers_status_check
  check (status in ('pending','confirmed','unsubscribed'));
-- Subscribers who consented under the old single opt-in stay confirmed.
update public.newsletter_subscribers
   set status = 'confirmed', confirmed_at = coalesce(confirmed_at, consented_at)
 where confirmed_at is null and unsubscribed_at is null
   and confirm_token_hash is null;
create index if not exists newsletter_confirm_token_idx
  on public.newsletter_subscribers (confirm_token_hash);
create index if not exists newsletter_unsubscribe_token_idx
  on public.newsletter_subscribers (unsubscribe_token_hash);
alter table public.newsletter_subscribers enable row level security;
revoke all on public.newsletter_subscribers from public, anon, authenticated;
grant all on public.newsletter_subscribers to service_role;

-- ------------------------------------------- active products must have price
create or replace function public.guard_active_product_price()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(new.is_active, false) and coalesce(new.price, 0) <= 0 then
    raise exception 'Active products must have a price above zero';
  end if;
  return new;
end $$;
drop trigger if exists guard_active_product_price on public.products;
create trigger guard_active_product_price
  before insert or update of price, is_active on public.products
  for each row execute function public.guard_active_product_price();
revoke all on function public.guard_active_product_price() from public, anon, authenticated;

-- ------------------------------------------------------------ view counters
-- Counted through POST /api/views (rate limited) with the service role.
revoke all on function public.increment_product_views(uuid),
  public.increment_blog_views(uuid) from public, anon, authenticated;
grant execute on function public.increment_product_views(uuid),
  public.increment_blog_views(uuid) to service_role;

-- ---------------------------------------------------------------- checkout
-- Same contract as 20261229000000 plus: 200-unit cap, deterministic zone
-- match (array order), repeat-customer record refresh, 48h reservation,
-- payment fields in the response, Nigerian-state validation.
create or replace function public.create_checkout(p_body jsonb, p_key uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  existing orders; created orders; line record; product products;
  order_subtotal numeric := 0; total_units int := 0;
  v_payment_method text := coalesce(nullif(p_body->>'payment_method',''), 'pay_on_confirmation');
  v_zones jsonb; v_zone jsonb; v_fee numeric := 0;
  v_fee_confirmed boolean := false; v_zone_name text := null;
  v_state text := coalesce(p_body->>'state','');
begin
  if v_payment_method not in ('bank_transfer','cash_on_delivery','pay_on_confirmation') then
    raise exception 'Invalid payment method';
  end if;
  if lower(v_state) not in (
    'abia','adamawa','akwa ibom','anambra','bauchi','bayelsa','benue','borno',
    'cross river','delta','ebonyi','edo','ekiti','enugu','gombe','imo','jigawa',
    'kaduna','kano','katsina','kebbi','kogi','kwara','lagos','nasarawa','niger',
    'ogun','ondo','osun','oyo','plateau','rivers','sokoto','taraba','yobe',
    'zamfara','abuja','fct','federal capital territory') then
    raise exception 'Choose a Nigerian state';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,0));
  select * into existing from orders where idempotency_key=p_key;
  if found then
    if existing.request_fingerprint is distinct from md5(p_body::text) then
      raise exception 'Order reference belongs to another request';
    end if;
    return jsonb_build_object(
      'id',existing.id,'total',existing.total,'status',existing.status,
      'subtotal',existing.subtotal,'delivery_fee',existing.delivery_fee,
      'delivery_fee_confirmed',existing.delivery_fee_confirmed,
      'confirmed_delivery_fee',existing.confirmed_delivery_fee,
      'delivery_zone',existing.delivery_zone,
      'grand_total',existing.grand_total,
      'payment_method',existing.payment_method,
      'payment_status',existing.payment_status,
      'amount_paid',existing.amount_paid,
      'reservation_expires_at',existing.reservation_expires_at,
      'created',false);
  end if;
  if jsonb_array_length(p_body->'items') not between 1 and 50 then
    raise exception 'Invalid cart';
  end if;
  select coalesce(sum((x->>'quantity')::int),0) into total_units
    from jsonb_array_elements(p_body->'items') x;
  if total_units not between 1 and 200 then
    raise exception 'Orders are limited to 200 items';
  end if;
  for line in select (x->>'product_id')::uuid id,sum((x->>'quantity')::int)::int quantity,
      min((x->>'expected_price')::numeric) expected_price,max((x->>'expected_price')::numeric) max_price
      from jsonb_array_elements(p_body->'items') x group by (x->>'product_id')::uuid order by 1
  loop
    select * into product from products where id=line.id for update;
    if not found or product.is_active is distinct from true then
      raise exception 'A product is no longer available';
    end if;
    if line.quantity not between 1 and 100 then raise exception 'Invalid combined quantity'; end if;
    if coalesce(product.price,0) <= 0 then raise exception 'A product is no longer available'; end if;
    if coalesce(product.availability,'out_of_stock') not in ('in_stock','pre_order')
       or (product.availability<>'pre_order' and product.stock<line.quantity) then
      raise exception '% does not have enough stock',product.name;
    end if;
    if line.expected_price is null or line.expected_price<>product.price
       or line.max_price<>product.price then
      raise exception 'Prices changed. Refresh your cart before submitting';
    end if;
    order_subtotal=order_subtotal+product.price*line.quantity;
  end loop;
  select delivery_zones into v_zones from settings order by updated_at desc nulls last limit 1;
  if v_zones is not null and jsonb_typeof(v_zones)='array' then
    select z into v_zone
      from jsonb_array_elements(v_zones) with ordinality as t(z, ord)
     where exists (
       select 1 from jsonb_array_elements_text(coalesce(z->'states','[]'::jsonb)) s
        where lower(s) = lower(v_state))
     order by ord limit 1;
    if v_zone is null then
      select z into v_zone
        from jsonb_array_elements(v_zones) with ordinality as t(z, ord)
       where coalesce(z->'states','[]'::jsonb) ? '*'
       order by ord limit 1;
    end if;
    if v_zone is not null and coalesce((v_zone->>'fee')::numeric,-1) >= 0 then
      v_fee := round((v_zone->>'fee')::numeric,2);
      v_fee_confirmed := true;
      v_zone_name := v_zone->>'name';
    end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(p_body->>'customer_email'),1));
  update customers set
    name = p_body->>'customer_name', phone = p_body->>'customer_phone',
    address = p_body->>'customer_address', state = p_body->>'state',
    city = p_body->>'city'
   where lower(email) = lower(p_body->>'customer_email');
  if not found then
    insert into customers(name,email,phone,address,state,city,total_orders,total_spent)
      values(p_body->>'customer_name',lower(p_body->>'customer_email'),p_body->>'customer_phone',
             p_body->>'customer_address',p_body->>'state',p_body->>'city',0,0);
  end if;
  insert into orders(customer_name,customer_email,customer_phone,customer_address,state,city,notes,
      total,subtotal,delivery_fee,delivery_fee_confirmed,confirmed_delivery_fee,delivery_zone,
      grand_total,payment_method,payment_status,amount_paid,reservation_expires_at,
      status,idempotency_key,inventory_reserved,request_fingerprint)
    values(p_body->>'customer_name',lower(p_body->>'customer_email'),p_body->>'customer_phone',
           p_body->>'customer_address',p_body->>'state',p_body->>'city',p_body->>'notes',
           order_subtotal+v_fee,order_subtotal,v_fee,v_fee_confirmed,
           case when v_fee_confirmed then v_fee else null end,v_zone_name,
           order_subtotal+v_fee,v_payment_method,'unpaid',0,
           now() + interval '48 hours',
           'pending',p_key,true,md5(p_body::text)) returning * into created;
  for line in select (x->>'product_id')::uuid id,sum((x->>'quantity')::int)::int quantity
      from jsonb_array_elements(p_body->'items') x group by 1 loop
    select * into product from products where id=line.id;
    insert into order_items(order_id,product_id,product_name,quantity,price,stock_reserved)
      values(created.id,product.id,product.name,line.quantity,product.price,
             product.availability<>'pre_order');
    if product.availability<>'pre_order' then
      update products set stock=stock-line.quantity where id=product.id;
    end if;
  end loop;
  return jsonb_build_object(
    'id',created.id,'total',created.total,'status',created.status,
    'subtotal',created.subtotal,'delivery_fee',created.delivery_fee,
    'delivery_fee_confirmed',created.delivery_fee_confirmed,
    'confirmed_delivery_fee',created.confirmed_delivery_fee,
    'delivery_zone',created.delivery_zone,
    'grand_total',created.grand_total,
    'payment_method',created.payment_method,
    'payment_status',created.payment_status,
    'amount_paid',created.amount_paid,
    'reservation_expires_at',created.reservation_expires_at,
    'created',true);
end $$;
revoke all on function public.create_checkout(jsonb,uuid) from public, anon, authenticated;
grant execute on function public.create_checkout(jsonb,uuid) to service_role;

-- ------------------------------------------------- admin preview execution
-- Changes from 20261229000000: private settings fields removed from the
-- allow-list (use /api/admin/private-settings), expected snapshots are
-- compared by containment after stripping private/PII keys, and rollback
-- journals store after-rows with private/PII keys stripped. Payment money
-- fields are deliberately not editable here; use update_order_payment.
create or replace function public.execute_admin_preview(p_request_id uuid,p_user_id uuid,p_rollback boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare req ai_change_requests; action jsonb; resource text; operation text; target uuid;
  changes jsonb; before_row jsonb; after_row jsonb; expected jsonb; journal jsonb='[]';
  redacted text[];
  columns_sql text; values_sql text; set_sql text; allowed jsonb = '{"profiles":["full_name","role"],"media":["name","alt","folder"],"orders":["status","notes"],"customers":["name","phone","address","state","city"],"uploaded_icons":["name","slug","tags","svg_content","width","height"],"products":["name","slug","description","features","specifications","category_id","brand_id","price","compare_price","stock","sku","warranty","availability","images","is_featured","is_active","seo_title","seo_description"],"categories":["name","slug","description","image","parent_id","order","is_active"],"brands":["name","slug","logo","description","is_active"],"screen_compatibility":["brand","model","series","screen_code","manufacturer_model","compatible_with","notes","is_active"],"blog_posts":["title","slug","content","excerpt","image","category","tags","author","is_published","published_at","seo_title","seo_description"],"faqs":["question","answer","category","sort_order","is_published"],"testimonials":["name","role","company","content","rating","image","avatar","is_published","is_featured","sort_order"],"services":["title","description","icon","color","features","order_index","is_active"],"homepage_sections":["section_key","section_type","title","subtitle","description","button_text","button_url","image","background_image","icon","color","background_color","sort_order","is_active","metadata"],"feature_cards":["section_id","title","description","icon_library","icon_name","icon_color","url","sort_order","is_active"],"statistics":["context","label","value","suffix","icon_library","icon_name","sort_order","is_active","is_verified"],"navigation_items":["location","label","url","icon_library","icon_name","parent_id","sort_order","is_active","is_new_tab"],"footer_sections":["section_key","title","content","icon_library","icon_name","links","sort_order","is_active"],"social_links":["platform","label","icon_library","icon_name","url","is_visible","sort_order"],"company_info":["info_key","info_type","title","content","image","icon_library","icon_name","sort_order","is_active"],"content_blocks":["block_key","block_type","title","content","page","position","sort_order","is_active"],"settings":["company_name","logo","phone","whatsapp","email","address","business_hours","social_media","homepage_hero_title","homepage_hero_subtitle","hero_banner","about_text","footer_text","seo_title","seo_description","seo_keywords","google_maps_embed","delivery_zones","returns_window_days","delivery_areas"]}'::jsonb;
begin
  if not exists(select 1 from profiles where id=p_user_id and role in ('admin','editor')) then raise exception 'Forbidden'; end if;
  select * into req from ai_change_requests where id=p_request_id and created_by=p_user_id for update;
  if not found then raise exception 'Preview not found'; end if;
  if (not p_rollback and req.status<>'pending') or (p_rollback and req.status<>'applied') then raise exception 'This preview has already been processed'; end if;
  for action in select value from jsonb_array_elements(case when p_rollback then req.rollback_actions else req.actions end) loop
    resource=action->>'resource'; operation=action->>'operation'; changes=coalesce(action->'changes','{}'::jsonb); target=(action->>'targetId')::uuid; expected=action->'expected';
    redacted := case resource
      when 'settings' then array['bank_transfer_details','notification_email','telegram_chat_id']
      when 'orders' then array['customer_name','customer_email','customer_phone','customer_address','idempotency_key','request_fingerprint']
      when 'customers' then array['email']
      when 'profiles' then array['email']
      else array[]::text[] end;
    if exists(select 1 from profiles where id=p_user_id and role='editor') and resource in ('products','categories','brands','screen_compatibility','orders','customers','settings','profiles') then raise exception 'Forbidden'; end if;
    if not allowed ? resource then raise exception 'Unsupported resource'; end if;
    if resource in ('settings','orders','customers','profiles','media') and operation<>'update' then raise exception 'This resource supports updates only'; end if;
    if operation not in ('create','update','delete') then raise exception 'Unsupported operation'; end if;
    if not p_rollback and exists(select 1 from jsonb_object_keys(changes) k where not (allowed->resource) ? k) then raise exception 'Unsupported field'; end if;
    before_row=null; after_row=null;
    if operation<>'create' then
      execute format('select to_jsonb(t) from public.%I t where id=$1 for update',resource) into before_row using target;
      if before_row is null then raise exception 'Record no longer exists'; end if;
      -- Timestamp keys are stripped: PostgREST and to_jsonb render
      -- timestamptz differently, which would false-positive as stale.
      if expected is not null and expected <> 'null'::jsonb
         and not ((before_row - redacted - array['created_at','updated_at','published_at','applied_at','rolled_back_at'])
                  @> (expected - redacted - array['created_at','updated_at','published_at','applied_at','rolled_back_at'])) then
        raise exception 'Record changed since preview. Generate a new preview before continuing';
      end if;
    end if;
    if operation='delete' then
      if resource='products' and exists(select 1 from order_items where product_id=target) then raise exception 'Product has order history. Archive it instead'; end if;
      if resource='categories' and (exists(select 1 from products where category_id=target) or exists(select 1 from categories where parent_id=target)) then raise exception 'Category still has products or children'; end if;
      if resource='brands' and exists(select 1 from products where brand_id=target) then raise exception 'Brand still has products'; end if;
      if resource='homepage_sections' and exists(select 1 from feature_cards where section_id=target) then raise exception 'Section still has feature cards'; end if;
      if resource='navigation_items' and exists(select 1 from navigation_items where parent_id=target) then raise exception 'Navigation item still has children'; end if;
      execute format('delete from public.%I where id=$1',resource) using target;
      journal=jsonb_build_array(jsonb_build_object('operation','create','resource',resource,'targetId',target,'changes',before_row - redacted,'expected',null))||journal;
    elsif operation='create' then
      target=coalesce(target,gen_random_uuid()); changes=changes||jsonb_build_object('id',target);
      select string_agg(format('%I',key),',' order by key),string_agg(format('r.%I',key),',' order by key) into columns_sql,values_sql from jsonb_object_keys(changes) key;
      execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I,$1) r returning to_jsonb(%I.*)',resource,columns_sql,values_sql,resource,resource) into after_row using changes;
      journal=jsonb_build_array(jsonb_build_object('operation','delete','resource',resource,'targetId',target,'changes','{}'::jsonb,'expected',after_row - redacted))||journal;
    else
      select string_agg(format('%I=r.%I',key,key),',' order by key) into set_sql from jsonb_object_keys(changes) key;
      if set_sql is null then raise exception 'No changes supplied'; end if;
      execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I,$1) r where t.id=$2 returning to_jsonb(t)',resource,set_sql,resource) into after_row using changes,target;
      journal=jsonb_build_array(jsonb_build_object('operation','update','resource',resource,'targetId',target,'changes',(select jsonb_object_agg(key,before_row->key) from jsonb_object_keys(changes) key),'expected',after_row - redacted))||journal;
    end if;
  end loop;
  update ai_change_requests set status=case when p_rollback then 'rolled_back' else 'applied' end,
    rollback_actions=case when p_rollback then rollback_actions else journal end,
    applied_at=case when p_rollback then applied_at else now() end,
    rolled_back_at=case when p_rollback then now() else null end,error=null where id=req.id;
  return jsonb_build_object('id',req.id,'status',case when p_rollback then 'rolled_back' else 'applied' end);
end $$;
revoke all on function public.execute_admin_preview(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.execute_admin_preview(uuid,uuid,boolean) to service_role;

-- AI preview discard (admin workstream): allow the 'discarded' status.
alter table public.ai_change_requests
  drop constraint if exists ai_change_requests_status_check;
alter table public.ai_change_requests
  add constraint ai_change_requests_status_check
  check (status in ('pending','applying','applied','failed','rolled_back','discarded'));
