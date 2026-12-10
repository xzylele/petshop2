-- =========================================================
-- Discount codes, made by each shop for its own supplies.
--
-- percent (1-90%, optional cap) or fixed amount; optional minimum spend,
-- usage limit, once per customer, start/end time. A code discounts only
-- the supplies of the shop that made it (not pets or deposits). The shop
-- pays for it: the order's amount due, which the shop is paid out, is
-- after the discount.
--
-- A use is counted when the order is placed and given back if the order is
-- cancelled or expires unpaid. Codes are private: customers can only check
-- one they type (preview_discount), never list them.
-- =========================================================

create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9]{3,20}$'),
  kind text not null check (kind in ('percent', 'fixed')),
  value integer not null check (value > 0),
  min_subtotal_satang integer not null default 0 check (min_subtotal_satang between 0 and 100000000),
  max_discount_satang integer check (max_discount_satang between 1 and 100000000),
  usage_limit integer check (usage_limit between 1 and 1000000),
  used_count integer not null default 0 check (used_count >= 0),
  once_per_customer boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (shop_id, code),
  check (kind <> 'percent' or value <= 90),
  check (kind <> 'fixed' or value <= 100000000),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

alter table public.orders
  add column discount_code_id uuid references public.discount_codes (id) on delete set null,
  add column discount_code text,
  add column discount_satang integer not null default 0 check (discount_satang >= 0);

create index orders_discount_code_idx on public.orders (discount_code_id) where discount_code_id is not null;

alter table public.discount_codes enable row level security;

create policy "shops manage own discount codes" on public.discount_codes
  for all to authenticated
  using (public.can_manage_shop(shop_id)) with check (public.can_manage_shop(shop_id));

-- used_count is the database's; the code itself is fixed once made (orders keep it)
revoke all on public.discount_codes from anon;
revoke insert, update on public.discount_codes from authenticated;
grant insert (shop_id, code, kind, value, min_subtotal_satang, max_discount_satang, usage_limit,
              once_per_customer, starts_at, ends_at, is_active)
  on public.discount_codes to authenticated;
grant update (kind, value, min_subtotal_satang, max_discount_satang, usage_limit,
              once_per_customer, starts_at, ends_at, is_active)
  on public.discount_codes to authenticated;

create or replace function public.guard_discount_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.code := upper(btrim(new.code));
  if tg_op = 'INSERT' and (select count(*) from public.discount_codes where shop_id = new.shop_id) >= 100 then
    raise exception 'too many discount codes' using errcode = '53400';
  end if;
  return new;
end $$;

create trigger discount_codes_guard
  before insert on public.discount_codes
  for each row execute function public.guard_discount_code();

revoke all on function public.guard_discount_code() from public, anon, authenticated;

-- ---------------------------------------------------------
-- How much a code takes off `p_base` (the shop's supplies), or an error
-- saying why it can't be used. Messages start with "discount:".
-- ---------------------------------------------------------
create or replace function public.discount_amount(p_code public.discount_codes, p_base integer, p_user uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_amount integer;
begin
  if not p_code.is_active then
    raise exception 'discount: not found' using errcode = 'P0002';
  end if;
  if p_code.starts_at is not null and p_code.starts_at > now() then
    raise exception 'discount: not started' using errcode = '22023';
  end if;
  if p_code.ends_at is not null and p_code.ends_at <= now() then
    raise exception 'discount: expired' using errcode = '22023';
  end if;
  if p_code.usage_limit is not null and p_code.used_count >= p_code.usage_limit then
    raise exception 'discount: used up' using errcode = '22023';
  end if;
  if p_code.once_per_customer and exists (
    select 1 from public.orders
    where user_id = p_user and discount_code_id = p_code.id and status <> 'cancelled'
  ) then
    raise exception 'discount: already used' using errcode = '22023';
  end if;
  if p_base <= 0 then
    raise exception 'discount: supplies only' using errcode = '22023';
  end if;
  if p_base < p_code.min_subtotal_satang then
    raise exception 'discount: minimum %', p_code.min_subtotal_satang using errcode = '22023';
  end if;

  v_amount := case p_code.kind
    when 'percent' then floor(p_base::numeric * p_code.value / 100)::integer
    else p_code.value
  end;
  if p_code.max_discount_satang is not null then
    v_amount := least(v_amount, p_code.max_discount_satang);
  end if;
  return least(v_amount, p_base);
end $$;

revoke all on function public.discount_amount(public.discount_codes, integer, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------
-- Checkout preview: what a typed code would take off this cart, per shop.
-- Same rules and prices as place_order. Returns [{shop_id, code, discount_satang}].
-- ---------------------------------------------------------
create or replace function public.preview_discount(p_code text, p_items jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_code text := upper(nullif(btrim(p_code), ''));
  v_rec record;
  v_dc public.discount_codes%rowtype;
  v_result jsonb := '[]'::jsonb;
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if v_code is null or v_code !~ '^[A-Z0-9]{3,20}$' then
    raise exception 'discount: not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 50 then
    raise exception 'invalid items' using errcode = '22023';
  end if;

  for v_rec in
    select p.shop_id,
      coalesce(sum(coalesce(v.price_satang, p.price_satang) * least(greatest(i.quantity, 1), 99))
        filter (where p.kind = 'supply'), 0)::integer as base
    from jsonb_to_recordset(p_items) as i (product_id uuid, variant_id uuid, quantity integer)
    join public.products p on p.id = i.product_id and p.is_active and public.shop_sells(p.shop_id, p.kind)
    left join public.product_variants v on v.id = i.variant_id and v.product_id = p.id
    group by p.shop_id
  loop
    select * into v_dc from public.discount_codes where shop_id = v_rec.shop_id and code = v_code;
    continue when not found;
    v_result := v_result || jsonb_build_object(
      'shop_id', v_rec.shop_id,
      'code', v_dc.code,
      'discount_satang', public.discount_amount(v_dc, v_rec.base, v_user)
    );
  end loop;

  if jsonb_array_length(v_result) = 0 then
    raise exception 'discount: not found' using errcode = 'P0002';
  end if;
  return v_result;
end $$;

revoke all on function public.preview_discount(text, jsonb) from public, anon;
grant execute on function public.preview_discount(text, jsonb) to authenticated;

-- ---------------------------------------------------------
-- Cancelling / expiring an unpaid checkout also gives back code uses.
-- ---------------------------------------------------------
create or replace function public.release_checkout_now(p_checkout_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orders uuid[];
begin
  -- Lock before touching stock, so a confirmation can't land halfway through
  select array_agg(id) into v_orders from (
    select id from public.orders
    where checkout_id = p_checkout_id and status = 'pending'
    for update
  ) o;

  if v_orders is null then
    return;
  end if;

  perform public.restock_order_items(v_orders);

  update public.discount_codes d
  set used_count = greatest(d.used_count - t.n, 0)
  from (
    select discount_code_id, count(*)::integer as n
    from public.orders
    where id = any (v_orders) and discount_code_id is not null
    group by discount_code_id
  ) t
  where d.id = t.discount_code_id;

  update public.orders set status = 'cancelled', expires_at = null, updated_at = now()
  where id = any (v_orders);
end $$;

-- ---------------------------------------------------------
-- place_order gains an optional discount code (new signature).
-- ---------------------------------------------------------
drop function public.place_order(jsonb, jsonb, date, text);

create or replace function public.place_order(
  p_items jsonb,
  p_address jsonb,
  p_visit_date date,
  p_payment_method text,
  p_discount_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_checkout uuid := gen_random_uuid();
  v_order_id uuid;
  v_item jsonb;
  v_qty integer;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_variant_id uuid;
  v_price integer;
  v_has_pet boolean := false;
  v_has_supply boolean := false;
  v_charge integer;
  v_deposit boolean;
  v_settings public.store_settings%rowtype;
  v_code text := upper(nullif(btrim(p_discount_code), ''));
  v_rec record;
  v_dc public.discount_codes%rowtype;
  v_disc integer;
  v_applied integer := 0;
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;

  if p_payment_method not in ('promptpay', 'card') then
    raise exception 'invalid payment method' using errcode = '22023';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'cart is empty' using errcode = '22023';
  end if;

  if jsonb_array_length(p_items) > 50 then
    raise exception 'too many items' using errcode = '22023';
  end if;

  select * into v_settings from public.store_settings where id;

  -- Unpaid checkouts hold stock: cap them so one account cannot lock up the shops
  if (
    select count(distinct checkout_id) from public.orders
    where user_id = v_user and status = 'pending' and expires_at > now()
  ) >= v_settings.max_pending_orders then
    raise exception 'too many unpaid orders' using errcode = '53400';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 99 then
      raise exception 'invalid quantity' using errcode = '22023';
    end if;
    v_variant_id := nullif(v_item ->> 'variant_id', '')::uuid;

    -- Lock the row so two buyers cannot take the last unit at once
    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid and is_active
    for update;

    if not found or not public.shop_sells(v_product.shop_id, v_product.kind) then
      raise exception 'product not available' using errcode = 'P0002';
    end if;

    if v_product.kind = 'pet' and v_qty <> 1 then
      raise exception 'a pet can only be reserved once' using errcode = '22023';
    end if;

    if exists (select 1 from public.product_variants where product_id = v_product.id) then
      if v_variant_id is null then
        raise exception 'choose an option: %', v_product.name using errcode = '22023';
      end if;
      select * into v_variant
      from public.product_variants
      where id = v_variant_id and product_id = v_product.id
      for update;
      if not found then
        raise exception 'option not available' using errcode = 'P0002';
      end if;
      if v_variant.stock < v_qty then
        raise exception 'out of stock: % (%)', v_product.name, v_variant.name using errcode = 'P0001';
      end if;
      update public.product_variants set stock = stock - v_qty where id = v_variant.id;
      v_price := v_variant.price_satang;
    else
      if v_variant_id is not null then
        raise exception 'option not available' using errcode = 'P0002';
      end if;
      if v_product.stock < v_qty then
        raise exception 'out of stock: %', v_product.name using errcode = 'P0001';
      end if;
      update public.products set stock = stock - v_qty where id = v_product.id;
      v_price := v_product.price_satang;
    end if;

    -- One order per shop in this checkout
    select id into v_order_id
    from public.orders
    where checkout_id = v_checkout and shop_id = v_product.shop_id;

    if not found then
      insert into public.orders
        (user_id, shop_id, checkout_id, status, subtotal_satang, shipping_satang, total_satang, payment_method, expires_at)
      values
        (v_user, v_product.shop_id, v_checkout, 'pending', 0, 0, 0, p_payment_method, now() + interval '30 minutes')
      returning id into v_order_id;
    end if;

    v_deposit := v_product.kind = 'pet' and v_product.deposit_satang is not null;
    v_charge := case when v_deposit then v_product.deposit_satang else v_price * v_qty end;

    insert into public.order_items
      (order_id, product_id, product_name, unit_price_satang, quantity, kind, charge_satang, is_deposit, variant_id, variant_name)
    values
      (v_order_id, v_product.id, v_product.name, v_price, v_qty, v_product.kind, v_charge, v_deposit,
       case when v_variant_id is not null then v_variant.id end,
       case when v_variant_id is not null then v_variant.name end);

    v_has_pet := v_has_pet or v_product.kind = 'pet';
    v_has_supply := v_has_supply or v_product.kind = 'supply';
  end loop;

  if v_has_pet and (p_visit_date is null or p_visit_date < current_date) then
    raise exception 'choose a visit date' using errcode = '22023';
  end if;

  if v_has_supply and (p_address is null or jsonb_typeof(p_address) <> 'object') then
    raise exception 'shipping address required' using errcode = '22023';
  end if;

  -- Totals per shop order. Each shop ships its own supplies at its own fee;
  -- pets are picked up at the shop.
  update public.orders o set
    subtotal_satang = t.subtotal,
    shipping_satang = t.shipping,
    total_satang = t.subtotal + t.shipping,
    amount_due_satang = t.due + t.shipping,
    shipping_address = case when t.has_supply then p_address end,
    visit_date = case when t.has_pet then p_visit_date end
  from (
    select
      oi.order_id,
      sum(oi.unit_price_satang * oi.quantity)::integer as subtotal,
      sum(oi.charge_satang)::integer as due,
      bool_or(oi.kind = 'supply') as has_supply,
      bool_or(oi.kind = 'pet') as has_pet,
      case when bool_or(oi.kind = 'supply') then max(s.shipping_fee_satang) else 0 end as shipping
    from public.order_items oi
    join public.orders o2 on o2.id = oi.order_id
    join public.shops s on s.id = o2.shop_id
    where o2.checkout_id = v_checkout
    group by oi.order_id
  ) t
  where o.id = t.order_id;

  -- Discount code: applies to the supplies of each shop in the cart that
  -- has this code. The shop pays for it (its payout is the amount due).
  if v_code is not null then
    for v_rec in
      select o.id as order_id, o.shop_id,
        coalesce(sum(oi.unit_price_satang * oi.quantity) filter (where oi.kind = 'supply'), 0)::integer as base
      from public.orders o
      join public.order_items oi on oi.order_id = o.id
      where o.checkout_id = v_checkout
      group by o.id, o.shop_id
    loop
      select * into v_dc from public.discount_codes
      where shop_id = v_rec.shop_id and code = v_code
      for update;
      continue when not found;

      v_disc := public.discount_amount(v_dc, v_rec.base, v_user);
      update public.discount_codes set used_count = used_count + 1 where id = v_dc.id;
      update public.orders set
        discount_code_id = v_dc.id,
        discount_code = v_dc.code,
        discount_satang = v_disc,
        total_satang = total_satang - v_disc,
        amount_due_satang = amount_due_satang - v_disc
      where id = v_rec.order_id;
      v_applied := v_applied + 1;
    end loop;

    if v_applied = 0 then
      raise exception 'discount: not found' using errcode = 'P0002';
    end if;
  end if;

  return v_checkout;
end $$;

revoke all on function public.place_order(jsonb, jsonb, date, text, text) from public, anon;
grant execute on function public.place_order(jsonb, jsonb, date, text, text) to authenticated;
