-- Delivery zones/fees, payment method and honest order totals (MKF-015).
-- Additive and backward compatible: old checkout bodies (no payment_method)
-- keep working, and with no zones configured the delivery fee is recorded as
-- unconfirmed (0 + delivery_fee_confirmed=false) for the shop to confirm
-- before fulfilment, exactly as the storefront copy promises.
--
-- Zone format in settings.delivery_zones (admin-configured JSON):
--   [{"name":"Lagos","states":["Lagos"],"fee":2500},
--    {"name":"Nationwide","states":["*"],"fee":6000}]
-- Matching rule mirrors src/lib/commerce/delivery.ts: exact state match
-- (case-insensitive) first, then a "*" fallback zone, else unconfirmed.

alter table public.settings
  add column if not exists delivery_zones jsonb not null default '[]'::jsonb,
  add column if not exists returns_window_days integer not null default 7,
  add column if not exists delivery_areas text,
  add column if not exists bank_transfer_details text;

alter table public.orders
  add column if not exists subtotal numeric(12,2),
  add column if not exists delivery_fee numeric(12,2) not null default 0,
  add column if not exists delivery_fee_confirmed boolean not null default false,
  add column if not exists delivery_zone text,
  add column if not exists grand_total numeric(12,2),
  add column if not exists payment_method text not null default 'pay_on_confirmation';

-- Existing orders: total was the product subtotal.
update public.orders
   set subtotal = coalesce(subtotal, total),
       grand_total = coalesce(grand_total, total)
 where subtotal is null or grand_total is null;

alter table public.orders
  drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('bank_transfer','cash_on_delivery','pay_on_confirmation'));
alter table public.orders
  drop constraint if exists orders_delivery_fee_check;
alter table public.orders
  add constraint orders_delivery_fee_check check (delivery_fee >= 0);
alter table public.settings
  drop constraint if exists settings_returns_window_check;
alter table public.settings
  add constraint settings_returns_window_check
  check (returns_window_days between 1 and 90);

-- The seeded placeholder number must never be shown to customers. Clear it
-- wherever it is still stored; the admin enters the real numbers in
-- Admin -> Settings. (App code also treats it as unconfigured.)
update public.settings set phone = null where phone in ('+2348000000000','2348000000000');
update public.settings set whatsapp = null where whatsapp in ('+2348000000000','2348000000000');

create or replace function public.create_checkout(p_body jsonb, p_key uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  existing orders; created orders; line record; product products;
  quantity_sum int; order_subtotal numeric := 0;
  v_payment_method text := coalesce(nullif(p_body->>'payment_method',''), 'pay_on_confirmation');
  v_zones jsonb; v_zone jsonb; v_fee numeric := 0;
  v_fee_confirmed boolean := false; v_zone_name text := null;
  v_state text := coalesce(p_body->>'state','');
begin
  if v_payment_method not in ('bank_transfer','cash_on_delivery','pay_on_confirmation') then
    raise exception 'Invalid payment method';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_key::text,0));
  select * into existing from orders where idempotency_key=p_key;
  if found then
    if existing.request_fingerprint is distinct from md5(p_body::text) then raise exception 'Order reference belongs to another request'; end if;
    return jsonb_build_object(
      'id',existing.id,'total',existing.total,'status',existing.status,
      'subtotal',existing.subtotal,'delivery_fee',existing.delivery_fee,
      'delivery_fee_confirmed',existing.delivery_fee_confirmed,
      'delivery_zone',existing.delivery_zone,
      'grand_total',existing.grand_total,
      'payment_method',existing.payment_method,'created',false);
  end if;
  if jsonb_array_length(p_body->'items') not between 1 and 50 then raise exception 'Invalid cart'; end if;
  -- Lock in a deterministic order and aggregate duplicate lines before checking stock.
  for line in select (x->>'product_id')::uuid id,sum((x->>'quantity')::int)::int quantity,
      min((x->>'expected_price')::numeric) expected_price,max((x->>'expected_price')::numeric) max_price
      from jsonb_array_elements(p_body->'items') x group by (x->>'product_id')::uuid order by 1
  loop
    select * into product from products where id=line.id for update;
    if not found or product.is_active is distinct from true then raise exception 'A product is no longer available'; end if;
    if line.quantity not between 1 and 100 then raise exception 'Invalid combined quantity'; end if;
    if coalesce(product.availability,'out_of_stock') not in ('in_stock','pre_order') or (product.availability<>'pre_order' and product.stock<line.quantity) then raise exception '% does not have enough stock',product.name; end if;
    if line.expected_price is null or line.expected_price<>product.price or line.max_price<>product.price then raise exception 'Prices changed. Refresh your cart before submitting'; end if;
    order_subtotal=order_subtotal+product.price*line.quantity;
  end loop;
  -- Delivery fee: server-authoritative, from admin-configured zones.
  select delivery_zones into v_zones from settings order by updated_at desc nulls last limit 1;
  if v_zones is not null and jsonb_typeof(v_zones)='array' then
    select z into v_zone
      from jsonb_array_elements(v_zones) z
     where exists (
       select 1 from jsonb_array_elements_text(coalesce(z->'states','[]'::jsonb)) s
        where lower(s) = lower(v_state))
     limit 1;
    if v_zone is null then
      select z into v_zone
        from jsonb_array_elements(v_zones) z
       where coalesce(z->'states','[]'::jsonb) ? '*'
       limit 1;
    end if;
    if v_zone is not null and coalesce((v_zone->>'fee')::numeric,-1) >= 0 then
      v_fee := round((v_zone->>'fee')::numeric,2);
      v_fee_confirmed := true;
      v_zone_name := v_zone->>'name';
    end if;
  end if;
  -- Customer identity is serialized to avoid duplicate rows and lost aggregate updates.
  perform pg_advisory_xact_lock(hashtextextended(lower(p_body->>'customer_email'),1));
  if not exists(select 1 from customers where lower(email)=lower(p_body->>'customer_email')) then
    insert into customers(name,email,phone,address,state,city,total_orders,total_spent)
      values(p_body->>'customer_name',lower(p_body->>'customer_email'),p_body->>'customer_phone',p_body->>'customer_address',p_body->>'state',p_body->>'city',0,0);
  end if;
  insert into orders(customer_name,customer_email,customer_phone,customer_address,state,city,notes,total,subtotal,delivery_fee,delivery_fee_confirmed,delivery_zone,grand_total,payment_method,status,idempotency_key,inventory_reserved,request_fingerprint)
    values(p_body->>'customer_name',lower(p_body->>'customer_email'),p_body->>'customer_phone',p_body->>'customer_address',p_body->>'state',p_body->>'city',p_body->>'notes',
           order_subtotal+v_fee,order_subtotal,v_fee,v_fee_confirmed,v_zone_name,order_subtotal+v_fee,v_payment_method,
           'pending',p_key,true,md5(p_body::text)) returning * into created;
  for line in select (x->>'product_id')::uuid id,sum((x->>'quantity')::int)::int quantity from jsonb_array_elements(p_body->'items') x group by 1 loop
    select * into product from products where id=line.id;
    insert into order_items(order_id,product_id,product_name,quantity,price,stock_reserved) values(created.id,product.id,product.name,line.quantity,product.price,product.availability<>'pre_order');
    if product.availability<>'pre_order' then update products set stock=stock-line.quantity where id=product.id; end if;
  end loop;
  return jsonb_build_object(
    'id',created.id,'total',created.total,'status',created.status,
    'subtotal',created.subtotal,'delivery_fee',created.delivery_fee,
    'delivery_fee_confirmed',created.delivery_fee_confirmed,
    'delivery_zone',created.delivery_zone,
    'grand_total',created.grand_total,
    'payment_method',created.payment_method,'created',true);
end $$;
revoke all on function public.create_checkout(jsonb,uuid) from public, anon, authenticated;
grant execute on function public.create_checkout(jsonb,uuid) to service_role;

-- Order-notification destinations are owner-editable in admin (non-secret);
-- tokens/keys stay in environment variables only.
alter table public.settings
  add column if not exists notification_email text,
  add column if not exists telegram_chat_id text;

-- Manual admin saves and AI previews both execute through
-- execute_admin_preview(); extend its settings allow-list with the new
-- delivery/payment/notification fields so Business settings can save them.
create or replace function public.execute_admin_preview(p_request_id uuid,p_user_id uuid,p_rollback boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare req ai_change_requests; action jsonb; resource text; operation text; target uuid;
  changes jsonb; before_row jsonb; after_row jsonb; expected jsonb; journal jsonb='[]';
  columns_sql text; values_sql text; set_sql text; allowed jsonb = '{"profiles":["full_name","role"],"media":["name","alt","folder"],"orders":["status","notes"],"customers":["name","phone","address","state","city"],"uploaded_icons":["name","slug","tags","svg_content","width","height"],"products":["name","slug","description","features","specifications","category_id","brand_id","price","compare_price","stock","sku","warranty","availability","images","is_featured","is_active","seo_title","seo_description"],"categories":["name","slug","description","image","parent_id","order","is_active"],"brands":["name","slug","logo","description","is_active"],"screen_compatibility":["brand","model","series","screen_code","manufacturer_model","compatible_with","notes","is_active"],"blog_posts":["title","slug","content","excerpt","image","category","tags","author","is_published","published_at","seo_title","seo_description"],"faqs":["question","answer","category","sort_order","is_published"],"testimonials":["name","role","company","content","rating","image","avatar","is_published","is_featured","sort_order"],"services":["title","description","icon","color","features","order_index","is_active"],"homepage_sections":["section_key","section_type","title","subtitle","description","button_text","button_url","image","background_image","icon","color","background_color","sort_order","is_active","metadata"],"feature_cards":["section_id","title","description","icon_library","icon_name","icon_color","url","sort_order","is_active"],"statistics":["context","label","value","suffix","icon_library","icon_name","sort_order","is_active","is_verified"],"navigation_items":["location","label","url","icon_library","icon_name","parent_id","sort_order","is_active","is_new_tab"],"footer_sections":["section_key","title","content","icon_library","icon_name","links","sort_order","is_active"],"social_links":["platform","label","icon_library","icon_name","url","is_visible","sort_order"],"company_info":["info_key","info_type","title","content","image","icon_library","icon_name","sort_order","is_active"],"content_blocks":["block_key","block_type","title","content","page","position","sort_order","is_active"],"settings":["company_name","logo","phone","whatsapp","email","address","business_hours","social_media","homepage_hero_title","homepage_hero_subtitle","hero_banner","about_text","footer_text","seo_title","seo_description","seo_keywords","google_maps_embed","delivery_zones","returns_window_days","delivery_areas","bank_transfer_details","notification_email","telegram_chat_id"]}'::jsonb;
begin
  if not exists(select 1 from profiles where id=p_user_id and role in ('admin','editor')) then raise exception 'Forbidden'; end if;
  select * into req from ai_change_requests where id=p_request_id and created_by=p_user_id for update;
  if not found then raise exception 'Preview not found'; end if;
  if (not p_rollback and req.status<>'pending') or (p_rollback and req.status<>'applied') then raise exception 'This preview has already been processed'; end if;
  for action in select value from jsonb_array_elements(case when p_rollback then req.rollback_actions else req.actions end) loop
    resource=action->>'resource'; operation=action->>'operation'; changes=coalesce(action->'changes','{}'::jsonb); target=(action->>'targetId')::uuid; expected=action->'expected';
    if exists(select 1 from profiles where id=p_user_id and role='editor') and resource in ('products','categories','brands','screen_compatibility','orders','customers','settings','profiles') then raise exception 'Forbidden'; end if;
    if not allowed ? resource then raise exception 'Unsupported resource'; end if;
    if resource in ('settings','orders','customers','profiles','media') and operation<>'update' then raise exception 'This resource supports updates only'; end if;
    if operation not in ('create','update','delete') then raise exception 'Unsupported operation'; end if;
    if not p_rollback and exists(select 1 from jsonb_object_keys(changes) k where not (allowed->resource) ? k) then raise exception 'Unsupported field'; end if;
    before_row=null; after_row=null;
    if operation<>'create' then
      execute format('select to_jsonb(t) from public.%I t where id=$1 for update',resource) into before_row using target;
      if before_row is null then raise exception 'Record no longer exists'; end if;
      if before_row is distinct from expected then raise exception 'Record changed since preview. Generate a new preview before continuing'; end if;
    end if;
    if operation='delete' then
      -- Block cascades: all affected records must have their own visible preview.
      if resource='products' and exists(select 1 from order_items where product_id=target) then raise exception 'Product has order history. Archive it instead'; end if;
      if resource='categories' and (exists(select 1 from products where category_id=target) or exists(select 1 from categories where parent_id=target)) then raise exception 'Category still has products or children'; end if;
      if resource='brands' and exists(select 1 from products where brand_id=target) then raise exception 'Brand still has products'; end if;
      if resource='homepage_sections' and exists(select 1 from feature_cards where section_id=target) then raise exception 'Section still has feature cards'; end if;
      if resource='navigation_items' and exists(select 1 from navigation_items where parent_id=target) then raise exception 'Navigation item still has children'; end if;
      execute format('delete from public.%I where id=$1',resource) using target;
      -- Undo inserts can restore the ID plus approved fields, preserving timestamps via their defaults.
      journal=jsonb_build_array(jsonb_build_object('operation','create','resource',resource,'targetId',target,'changes',before_row,'expected',null))||journal;
    elsif operation='create' then
      target=coalesce(target,gen_random_uuid()); changes=changes||jsonb_build_object('id',target);
      select string_agg(format('%I',key),',' order by key),string_agg(format('r.%I',key),',' order by key) into columns_sql,values_sql from jsonb_object_keys(changes) key;
      execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I,$1) r returning to_jsonb(%I.*)',resource,columns_sql,values_sql,resource,resource) into after_row using changes;
      journal=jsonb_build_array(jsonb_build_object('operation','delete','resource',resource,'targetId',target,'changes','{}'::jsonb,'expected',after_row))||journal;
    else
      select string_agg(format('%I=r.%I',key,key),',' order by key) into set_sql from jsonb_object_keys(changes) key;
      if set_sql is null then raise exception 'No changes supplied'; end if;
      execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I,$1) r where t.id=$2 returning to_jsonb(t)',resource,set_sql,resource) into after_row using changes,target;
      journal=jsonb_build_array(jsonb_build_object('operation','update','resource',resource,'targetId',target,'changes',(select jsonb_object_agg(key,before_row->key) from jsonb_object_keys(changes) key),'expected',after_row))||journal;
    end if;
  end loop;
  -- Data changes and the undo journal commit together. Any exception rolls back everything.
  update ai_change_requests set status=case when p_rollback then 'rolled_back' else 'applied' end,
    rollback_actions=case when p_rollback then rollback_actions else journal end,
    applied_at=case when p_rollback then applied_at else now() end,
    rolled_back_at=case when p_rollback then now() else null end,error=null where id=req.id;
  return jsonb_build_object('id',req.id,'status',case when p_rollback then 'rolled_back' else 'applied' end);
end $$;
revoke all on function public.execute_admin_preview(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.execute_admin_preview(uuid,uuid,boolean) to service_role;
