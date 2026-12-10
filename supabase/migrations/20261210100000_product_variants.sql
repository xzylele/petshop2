-- =========================================================
-- Product options (variants): e.g. size or flavour, each with its own
-- price and stock. Supplies only; a pet is always a single animal.
--
-- When a product has options, its own price and stock are worked out by
-- the database: price = cheapest option, stock = sum of option stocks.
-- So the catalogue, filters and back-in-stock alerts keep working as is.
--
-- Orders keep the option name (snapshot) and its id, and stock is taken
-- from / given back to the option.
-- =========================================================

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  price_satang integer not null check (price_satang between 0 and 100000000),
  stock integer not null default 0 check (stock between 0 and 100000),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (product_id, name)
);

create index product_variants_product_idx on public.product_variants (product_id, sort_order);

alter table public.product_variants enable row level security;

-- Visible whenever the product is visible to you (products' own RLS applies)
create policy "read options of visible products" on public.product_variants
  for select using (exists (select 1 from public.products p where p.id = product_id));
create policy "shops write own product options" on public.product_variants
  for all to authenticated
  using (public.can_manage_product(product_id)) with check (public.can_manage_product(product_id));

revoke insert, update, delete on public.product_variants from anon;

alter table public.order_items
  add column variant_id uuid references public.product_variants (id) on delete set null,
  add column variant_name text check (char_length(variant_name) <= 60);

-- ---------- options: supplies only, at most 30, cannot move ----------
create or replace function public.guard_product_variant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.product_id <> old.product_id then
    raise exception 'cannot move an option to another product' using errcode = '22023';
  end if;
  if (select kind from public.products where id = new.product_id) <> 'supply' then
    raise exception 'only supplies can have options' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.product_variants where product_id = new.product_id) >= 30 then
    raise exception 'too many options' using errcode = '53400';
  end if;
  new.name := btrim(new.name);
  return new;
end $$;

create trigger product_variants_guard
  before insert or update on public.product_variants
  for each row execute function public.guard_product_variant();

-- ---------- product price/stock follow its options ----------
create or replace function public.product_variant_totals()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.product_variants where product_id = new.id) then
    if new.kind <> 'supply' then
      raise exception 'only supplies can have options' using errcode = '22023';
    end if;
    select coalesce(sum(stock), 0)::integer, min(price_satang)
      into new.stock, new.price_satang
    from public.product_variants
    where product_id = new.id;
  end if;
  return new;
end $$;

create trigger products_variant_totals
  before update on public.products
  for each row execute function public.product_variant_totals();

-- Any option change re-saves the product, which recomputes the totals above
-- (and fires the back-in-stock alert when the total goes from 0 to above 0).
create or replace function public.sync_product_from_variants()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products set stock = stock
  where id = case when tg_op = 'DELETE' then old.product_id else new.product_id end;
  return null;
end $$;

create trigger product_variants_sync
  after insert or update or delete on public.product_variants
  for each row execute function public.sync_product_from_variants();

revoke all on function public.guard_product_variant() from public, anon, authenticated;
revoke all on function public.product_variant_totals() from public, anon, authenticated;
revoke all on function public.sync_product_from_variants() from public, anon, authenticated;

-- ---------- give stock back for whole orders ----------
-- Grouped, so two lines of the same product both count. A line whose option
-- was deleted since gives nothing back (the option no longer exists).
create or replace function public.restock_order_items(p_order_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Same lock order as place_order: product rows first, then options
  perform 1 from public.products
  where id in (select product_id from public.order_items where order_id = any (p_order_ids))
  order by id
  for update;

  update public.product_variants v
  set stock = v.stock + t.qty
  from (
    select variant_id, sum(quantity)::integer as qty
    from public.order_items
    where order_id = any (p_order_ids) and variant_id is not null
    group by variant_id
  ) t
  where v.id = t.variant_id;

  update public.products p
  set stock = p.stock + t.qty
  from (
    select product_id, sum(quantity)::integer as qty
    from public.order_items
    where order_id = any (p_order_ids) and variant_name is null and product_id is not null
    group by product_id
  ) t
  where p.id = t.product_id;
end $$;

revoke all on function public.restock_order_items(uuid[]) from public, anon, authenticated;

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

  update public.orders set status = 'cancelled', expires_at = null, updated_at = now()
  where id = any (v_orders);
end $$;

-- ---------------------------------------------------------
-- place_order: items may carry variant_id. A product with options needs
-- one; a product without options must not have one.
-- ---------------------------------------------------------
create or replace function public.place_order(
  p_items jsonb,
  p_address jsonb,
  p_visit_date date,
  p_payment_method text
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

  return v_checkout;
end $$;

-- ---------------------------------------------------------
-- update_order_status: unchanged except refunds give stock back through
-- restock_order_items (to the option when there is one).
-- ---------------------------------------------------------
create or replace function public.update_order_status(
  p_order_id uuid,
  p_status public.order_status,
  p_tracking text default null
)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_tracking text := nullif(btrim(p_tracking), '');
  v_admin boolean := public.is_admin();
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or not public.can_manage_shop(v_order.shop_id) then
    raise exception 'order not found' using errcode = 'P0002';
  end if;

  if length(v_tracking) > 100 then
    raise exception 'tracking number too long' using errcode = '22023';
  end if;

  if not (
       (v_order.status = 'pending'   and p_status = 'cancelled')
    or (v_order.status = 'paid'      and p_status in ('shipped', 'completed', 'refunded'))
    or (v_order.status = 'reserved'  and p_status in ('completed', 'refunded'))
    or (v_order.status = 'shipped'   and p_status in ('shipped', 'completed'))
    or (v_order.status = 'completed' and p_status = 'refunded')
  ) then
    raise exception 'cannot change order from % to %', v_order.status, p_status using errcode = '22023';
  end if;

  if p_status in ('cancelled', 'refunded') and not v_admin then
    raise exception 'admin only' using errcode = '42501';
  end if;

  if p_status = 'refunded' and v_order.paid_out_at is not null then
    raise exception 'already paid out to the shop' using errcode = '22023';
  end if;

  if p_status = 'cancelled' then
    perform public.release_checkout(v_order.checkout_id);
    return 'cancelled';
  end if;

  if p_status = 'shipped' then
    if not exists (
      select 1 from public.order_items where order_id = p_order_id and kind = 'supply'
    ) then
      raise exception 'nothing to ship' using errcode = '22023';
    end if;
    if v_tracking is null then
      raise exception 'tracking number required' using errcode = '22023';
    end if;
  end if;

  -- Stock goes back only if the goods never left the shop. After completion
  -- the item is with the customer; the shop restocks by hand if it comes back.
  if p_status = 'refunded' and v_order.status in ('paid', 'reserved') then
    perform public.restock_order_items(array[p_order_id]);
  end if;

  update public.orders
  set status = p_status,
      tracking_number = case when p_status = 'shipped' then v_tracking else tracking_number end,
      completed_at = case when p_status = 'completed' then now() else completed_at end,
      updated_at = now()
  where id = p_order_id;

  return p_status;
end $$;
