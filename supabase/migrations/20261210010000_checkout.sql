-- =========================================================
-- Checkout: deposits for pets, server-side order placement,
-- payment confirmation and stock release.
--
-- Flow
--   1. Customer (authenticated) calls place_order(): prices and stock are
--      read from the database, never trusted from the browser. Stock is held.
--   2. The app opens a payment (Stripe Checkout) for amount_due_satang.
--   3. The payment webhook (service role) calls confirm_order_payment()
--      or release_order() if the payment expired / failed.
-- =========================================================

-- Deposit to reserve a pet. NULL = no deposit option: the full price is charged.
alter table public.products
  add column deposit_satang integer check (deposit_satang >= 0);

alter table public.products
  add constraint deposit_not_above_price check (deposit_satang is null or deposit_satang <= price_satang);

alter table public.orders
  add column amount_due_satang integer not null default 0 check (amount_due_satang >= 0),
  add column payment_method text check (payment_method in ('promptpay', 'card')),
  add column visit_date date,           -- appointment to see the pet at the farm
  add column expires_at timestamptz,    -- unpaid orders release their stock after this
  add column paid_at timestamptz;

alter table public.order_items
  add column kind public.product_kind not null default 'supply',
  add column charge_satang integer not null default 0 check (charge_satang >= 0), -- charged now
  add column is_deposit boolean not null default false;

-- Store-wide settings (one row). Shipping is read here so a caller cannot pick its own fee.
create table public.store_settings (
  id boolean primary key default true check (id),
  shipping_fee_satang integer not null default 0 check (shipping_fee_satang >= 0),
  max_pending_orders integer not null default 3 check (max_pending_orders > 0),
  updated_at timestamptz not null default now()
);
insert into public.store_settings default values;

alter table public.store_settings enable row level security;
create policy "public read store settings" on public.store_settings
  for select using (true);
create policy "admin update store settings" on public.store_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create index orders_pending_expiry_idx on public.orders (expires_at) where status = 'pending';

-- ---------------------------------------------------------
-- place_order
--   p_items:   [{"product_id": "<uuid>", "quantity": 1}, ...]
--   p_address: shipping address snapshot (required when supplies are ordered)
-- Returns the new order id.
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
  v_order_id uuid;
  v_item jsonb;
  v_qty integer;
  v_product public.products%rowtype;
  v_has_pet boolean := false;
  v_has_supply boolean := false;
  v_subtotal integer := 0;
  v_due integer := 0;
  v_charge integer;
  v_deposit boolean;
  v_settings public.store_settings%rowtype;
  v_shipping integer;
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

  -- Unpaid orders hold stock: cap them so one account cannot lock up the shop
  if (
    select count(*) from public.orders
    where user_id = v_user and status = 'pending' and expires_at > now()
  ) >= v_settings.max_pending_orders then
    raise exception 'too many unpaid orders' using errcode = '53400';
  end if;

  insert into public.orders (user_id, status, subtotal_satang, shipping_satang, total_satang, payment_method, expires_at)
  values (v_user, 'pending', 0, 0, 0, p_payment_method, now() + interval '30 minutes')
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 99 then
      raise exception 'invalid quantity' using errcode = '22023';
    end if;

    -- Lock the row so two buyers cannot take the last unit at once
    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid and is_active
    for update;

    if not found then
      raise exception 'product not available' using errcode = 'P0002';
    end if;

    if v_product.kind = 'pet' and v_qty <> 1 then
      raise exception 'a pet can only be reserved once' using errcode = '22023';
    end if;

    if v_product.stock < v_qty then
      raise exception 'out of stock: %', v_product.name using errcode = 'P0001';
    end if;

    update public.products set stock = stock - v_qty where id = v_product.id;

    v_deposit := v_product.kind = 'pet' and v_product.deposit_satang is not null;
    v_charge := case when v_deposit then v_product.deposit_satang else v_product.price_satang * v_qty end;

    insert into public.order_items
      (order_id, product_id, product_name, unit_price_satang, quantity, kind, charge_satang, is_deposit)
    values
      (v_order_id, v_product.id, v_product.name, v_product.price_satang, v_qty, v_product.kind, v_charge, v_deposit);

    v_subtotal := v_subtotal + v_product.price_satang * v_qty;
    v_due := v_due + v_charge;
    v_has_pet := v_has_pet or v_product.kind = 'pet';
    v_has_supply := v_has_supply or v_product.kind = 'supply';
  end loop;

  if v_has_pet and (p_visit_date is null or p_visit_date < current_date) then
    raise exception 'choose a visit date' using errcode = '22023';
  end if;

  if v_has_supply and (p_address is null or jsonb_typeof(p_address) <> 'object') then
    raise exception 'shipping address required' using errcode = '22023';
  end if;

  -- Shipping only applies to supplies (pets are picked up at the farm)
  v_shipping := case when v_has_supply then v_settings.shipping_fee_satang else 0 end;

  update public.orders set
    subtotal_satang = v_subtotal,
    shipping_satang = v_shipping,
    total_satang = v_subtotal + v_shipping,
    amount_due_satang = v_due + v_shipping,
    shipping_address = case when v_has_supply then p_address end,
    visit_date = case when v_has_pet then p_visit_date end
  where id = v_order_id;

  return v_order_id;
end $$;

-- ---------------------------------------------------------
-- confirm_order_payment: called by the payment webhook only.
-- Pets with a deposit become 'reserved'; everything else 'paid'.
-- Idempotent: a repeated webhook does nothing.
-- Returns the order's status afterwards, so the caller can spot a payment
-- that arrived for an order already cancelled (needs a refund).
-- ---------------------------------------------------------
create or replace function public.confirm_order_payment(p_order_id uuid, p_payment_ref text)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_has_deposit boolean;
begin
  select exists (
    select 1 from public.order_items where order_id = p_order_id and is_deposit
  ) into v_has_deposit;

  update public.orders set
    status = case when v_has_deposit then 'reserved'::public.order_status else 'paid'::public.order_status end,
    payment_provider = 'stripe',
    payment_ref = p_payment_ref,
    paid_at = now(),
    expires_at = null
  where id = p_order_id and status = 'pending';

  return (select status from public.orders where id = p_order_id);
end $$;

-- ---------------------------------------------------------
-- release_order: cancel an unpaid order and give its stock back.
-- Webhook (expired / failed payment) or the owner cancelling at checkout.
-- ---------------------------------------------------------
create or replace function public.release_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select user_id into v_owner
  from public.orders
  where id = p_order_id and status = 'pending'
  for update;

  if not found then
    return; -- already paid, cancelled or not found
  end if;

  -- Customers may only cancel their own orders; the service role may cancel any
  if auth.role() <> 'service_role' and v_owner is distinct from auth.uid() then
    raise exception 'not your order' using errcode = '42501';
  end if;

  update public.products p
  set stock = p.stock + oi.quantity
  from public.order_items oi
  where oi.order_id = p_order_id and oi.product_id = p.id;

  update public.orders set status = 'cancelled', expires_at = null where id = p_order_id;
end $$;

-- Who may call what
revoke all on function public.place_order(jsonb, jsonb, date, text) from public, anon;
grant execute on function public.place_order(jsonb, jsonb, date, text) to authenticated;

revoke all on function public.confirm_order_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.confirm_order_payment(uuid, text) to service_role;

revoke all on function public.release_order(uuid) from public, anon;
grant execute on function public.release_order(uuid) to authenticated, service_role;
