-- =========================================================
-- Marketplace: many shops sell on one site.
--
-- Money: the platform collects every payment (one Stripe Checkout for the
-- whole cart) and later transfers each shop its share by hand
-- (paid_out_at on the order). No commission yet.
--
-- One checkout makes one order per shop, linked by checkout_id, so each
-- shop ships, tracks and gets paid out for its own order.
--
-- Shops apply and an admin approves them. Live animals only from shops
-- whose animal-trading license an admin approved.
--
-- Replaces confirm_order_payment / release_order with checkout-wide
-- versions, and staff order changes go through update_order_status().
-- =========================================================

create type public.shop_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.license_status as enum ('none', 'pending', 'approved', 'rejected');

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  -- One shop per account. null = run by the platform's admins.
  owner_id uuid unique references auth.users (id) on delete set null,
  name text not null check (length(btrim(name)) between 2 and 100),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  description text check (length(description) <= 2000),
  phone text check (phone ~ '^0[0-9]{8,9}$'),
  province text check (length(province) <= 100),
  shipping_fee_satang integer not null default 0 check (shipping_fee_satang between 0 and 1000000),
  status public.shop_status not null default 'pending',
  review_note text check (length(review_note) <= 1000),
  pet_license_status public.license_status not null default 'none',
  pet_license_number text check (length(pet_license_number) <= 100),
  pet_license_path text,          -- file in the private "shop-documents" bucket
  pet_license_note text check (length(pet_license_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index shops_status_idx on public.shops (status);

create trigger shops_updated_at before update on public.shops
  for each row execute function public.set_updated_at();

-- Where the platform transfers a shop's money. Kept apart from shops so
-- the public shop listing never exposes it.
create table public.shop_payout_accounts (
  shop_id uuid primary key references public.shops (id) on delete cascade,
  bank_name text not null check (length(bank_name) <= 100),
  account_name text not null check (length(account_name) <= 150),
  account_number text not null check (account_number ~ '^[0-9]{10,15}$'),
  updated_at timestamptz not null default now()
);

create trigger shop_payout_accounts_updated_at before update on public.shop_payout_accounts
  for each row execute function public.set_updated_at();

-- ---------- the original store becomes the first shop ----------

insert into public.shops (id, owner_id, name, slug, description, status, pet_license_status, shipping_fee_satang)
values (
  '33333333-0000-0000-0000-000000000001',
  (select id from public.profiles where role = 'admin' order by created_at limit 1),
  'PetShop',
  'petshop',
  'ร้านต้นฉบับของแพลตฟอร์ม',
  'approved',
  'approved',
  (select shipping_fee_satang from public.store_settings where id)
);

alter table public.products add column shop_id uuid references public.shops (id) on delete restrict;
update public.products set shop_id = '33333333-0000-0000-0000-000000000001' where shop_id is null;
alter table public.products alter column shop_id set not null;
create index products_shop_idx on public.products (shop_id);

-- ---------- helpers ----------

-- Admins manage every shop; owners manage their own.
create or replace function public.can_manage_shop(p_shop_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (
    select 1 from public.shops where id = p_shop_id and owner_id = (select auth.uid())
  );
$$;

create or replace function public.can_manage_product(p_product_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.products where id = p_product_id and public.can_manage_shop(shop_id)
  );
$$;

-- Is this shop open for this kind of product? Pets need an approved license.
create or replace function public.shop_sells(p_shop_id uuid, p_kind public.product_kind)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.shops
    where id = p_shop_id
      and status = 'approved'
      and (p_kind = 'supply' or pet_license_status = 'approved')
  );
$$;

-- Storage paths: "products/<product id>/<file>" and "<shop id>/<file>"
create or replace function public.can_manage_product_path(p_path text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if p_path !~ '^products/[0-9a-fA-F-]{36}/[^/]+$' then
    return false;
  end if;
  return public.can_manage_product(split_part(p_path, '/', 2)::uuid);
exception when invalid_text_representation then
  return false;
end $$;

create or replace function public.can_manage_shop_path(p_path text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if p_path !~ '^[0-9a-fA-F-]{36}/[^/]+$' then
    return false;
  end if;
  return public.can_manage_shop(split_part(p_path, '/', 1)::uuid);
exception when invalid_text_representation then
  return false;
end $$;

-- True for the API's end users (customers, sellers). Migrations, the SQL
-- editor and the service role are not limited by the guards below.
create or replace function public.is_end_user()
returns boolean language sql stable as $$
  select current_user in ('anon', 'authenticated') and not public.is_admin();
$$;

-- Sellers may edit their shop's details, but not its review status.
create or replace function public.guard_shop()
returns trigger language plpgsql as $$
begin
  if not public.is_end_user() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.owner_id := auth.uid();
    new.status := 'pending';
    new.review_note := null;
    new.pet_license_note := null;
    new.pet_license_status := case when new.pet_license_path is null then 'none' else 'pending' end;
  else
    new.owner_id := old.owner_id;
    -- A rejected shop may send its application in again after fixing it
    if not (old.status = 'rejected' and new.status = 'pending') then
      new.status := old.status;
    end if;
    new.review_note := old.review_note;
    new.pet_license_note := old.pet_license_note;
    -- A new license file or number goes back to review
    if new.pet_license_path is distinct from old.pet_license_path
       or new.pet_license_number is distinct from old.pet_license_number then
      new.pet_license_status := case when new.pet_license_path is null then 'none' else 'pending' end;
    else
      new.pet_license_status := old.pet_license_status;
    end if;
  end if;
  return new;
end $$;

create trigger shops_guard before insert or update on public.shops
  for each row execute function public.guard_shop();

-- Pets only from licensed shops (clear error instead of a hidden listing)
create or replace function public.guard_product()
returns trigger language plpgsql as $$
begin
  if public.is_end_user() and new.kind = 'pet' and not exists (
    select 1 from public.shops where id = new.shop_id and pet_license_status = 'approved'
  ) then
    raise exception 'shop not licensed for pets' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger products_guard before insert or update of kind, shop_id on public.products
  for each row execute function public.guard_product();

-- ---------- orders: one per shop per checkout ----------

alter table public.orders
  add column shop_id uuid references public.shops (id) on delete restrict,
  add column checkout_id uuid,
  add column paid_out_at timestamptz,   -- when the platform transferred the shop's money
  add column payout_ref text;           -- bank transfer reference

update public.orders
set shop_id = '33333333-0000-0000-0000-000000000001', checkout_id = id
where shop_id is null;

alter table public.orders
  alter column shop_id set not null,
  alter column checkout_id set not null;

create index orders_checkout_idx on public.orders (checkout_id);
create index orders_shop_status_idx on public.orders (shop_id, status);

-- ---------- row level security ----------

alter table public.shops enable row level security;
alter table public.shop_payout_accounts enable row level security;

-- Checks the row's own columns: a lookup by id can't see a row being inserted
create policy "read open shops" on public.shops
  for select using (status = 'approved' or owner_id = (select auth.uid()) or public.is_admin());
create policy "apply for a shop" on public.shops
  for insert to authenticated with check (owner_id = (select auth.uid()) or public.is_admin());
create policy "manage own shop" on public.shops
  for update to authenticated using (public.can_manage_shop(id)) with check (public.can_manage_shop(id));
create policy "admin delete shops" on public.shops
  for delete to authenticated using (public.is_admin());

create policy "manage own payout account" on public.shop_payout_accounts
  for all to authenticated using (public.can_manage_shop(shop_id)) with check (public.can_manage_shop(shop_id));

drop policy "public read active products" on public.products;
drop policy "admin write products" on public.products;
create policy "read listed products" on public.products
  for select using ((is_active and public.shop_sells(shop_id, kind)) or public.can_manage_shop(shop_id));
create policy "shops write own products" on public.products
  for all to authenticated using (public.can_manage_shop(shop_id)) with check (public.can_manage_shop(shop_id));

drop policy "admin write product images" on public.product_images;
create policy "shops write own product images" on public.product_images
  for all to authenticated using (public.can_manage_product(product_id)) with check (public.can_manage_product(product_id));

drop policy "admin write pet details" on public.pet_details;
create policy "shops write own pet details" on public.pet_details
  for all to authenticated using (public.can_manage_product(product_id)) with check (public.can_manage_product(product_id));

drop policy "read own orders" on public.orders;
drop policy if exists "admin update orders" on public.orders;   -- changes go through update_order_status()
-- From an earlier draft of this feature, in case it was run
drop function if exists public.admin_update_order(uuid, public.order_status, text);
drop function if exists public.admin_customer_emails(uuid[]);
create policy "customers and shops read orders" on public.orders
  for select to authenticated using (user_id = (select auth.uid()) or public.can_manage_shop(shop_id));

drop policy "read own order items" on public.order_items;
create policy "customers and shops read order items" on public.order_items
  for select to authenticated using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = (select auth.uid()) or public.can_manage_shop(o.shop_id))
    )
  );

-- ---------- storage ----------

drop policy "admin upload product images" on storage.objects;
drop policy "admin update product images" on storage.objects;
drop policy "admin delete product images" on storage.objects;
create policy "shops upload product images" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and public.can_manage_product_path(name));
create policy "shops update product images" on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and public.can_manage_product_path(name));
create policy "shops delete product images" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and public.can_manage_product_path(name));

-- Private: licenses are seen by the shop and admins only
insert into storage.buckets (id, name, public)
values ('shop-documents', 'shop-documents', false)
on conflict (id) do nothing;

create policy "shops read own documents" on storage.objects
  for select to authenticated using (bucket_id = 'shop-documents' and public.can_manage_shop_path(name));
create policy "shops upload own documents" on storage.objects
  for insert to authenticated with check (bucket_id = 'shop-documents' and public.can_manage_shop_path(name));
create policy "shops delete own documents" on storage.objects
  for delete to authenticated using (bucket_id = 'shop-documents' and public.can_manage_shop_path(name));

-- ---------------------------------------------------------
-- place_order: same arguments as before. Splits the cart into one order
-- per shop and returns the checkout id that links them.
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

    if v_product.stock < v_qty then
      raise exception 'out of stock: %', v_product.name using errcode = 'P0001';
    end if;

    update public.products set stock = stock - v_qty where id = v_product.id;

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
    v_charge := case when v_deposit then v_product.deposit_satang else v_product.price_satang * v_qty end;

    insert into public.order_items
      (order_id, product_id, product_name, unit_price_satang, quantity, kind, charge_satang, is_deposit)
    values
      (v_order_id, v_product.id, v_product.name, v_product.price_satang, v_qty, v_product.kind, v_charge, v_deposit);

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
-- confirm_checkout_payment: payment webhook only. Pets with a deposit
-- become 'reserved'; everything else 'paid'. A repeated webhook does nothing.
-- Returns how many of the checkout's orders were already cancelled
-- (paid too late: refund by hand).
-- ---------------------------------------------------------
drop function public.confirm_order_payment(uuid, text);

create or replace function public.confirm_checkout_payment(p_checkout_id uuid, p_payment_ref text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.orders o set
    status = case
      when exists (select 1 from public.order_items oi where oi.order_id = o.id and oi.is_deposit)
        then 'reserved'::public.order_status
      else 'paid'::public.order_status
    end,
    payment_provider = 'stripe',
    payment_ref = p_payment_ref,
    paid_at = now(),
    expires_at = null
  where o.checkout_id = p_checkout_id and o.status = 'pending';

  return (
    select count(*)::integer from public.orders
    where checkout_id = p_checkout_id and status = 'cancelled'
  );
end $$;

-- ---------------------------------------------------------
-- release_checkout: cancel a checkout's unpaid orders and give the stock
-- back. Webhook (expired / failed payment), the customer, or an admin.
-- ---------------------------------------------------------
drop function public.release_order(uuid);

create or replace function public.release_checkout(p_checkout_id uuid)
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
  where checkout_id = p_checkout_id and status = 'pending'
  limit 1;

  if not found then
    return; -- already paid, cancelled or not found
  end if;

  if auth.role() <> 'service_role' and v_owner is distinct from auth.uid() and not public.is_admin() then
    raise exception 'not your order' using errcode = '42501';
  end if;

  -- Lock before touching stock, so a payment can't confirm halfway through
  perform 1 from public.orders
  where checkout_id = p_checkout_id and status = 'pending'
  for update;

  update public.products p
  set stock = p.stock + oi.quantity
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.checkout_id = p_checkout_id and o.status = 'pending' and oi.product_id = p.id;

  update public.orders set status = 'cancelled', expires_at = null
  where checkout_id = p_checkout_id and status = 'pending';
end $$;

-- ---------------------------------------------------------
-- update_order_status: the only way staff change an order.
--   shop or admin:  paid -> shipped | completed,  reserved -> completed,
--                   shipped -> completed,  shipped -> shipped (fix tracking)
--   admin only:     pending -> cancelled (the whole checkout),
--                   paid | reserved -> refunded (the platform holds the money;
--                   the refund itself is made in the Stripe dashboard)
-- refunded / cancelled put the stock back.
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
       (v_order.status = 'pending'  and p_status = 'cancelled')
    or (v_order.status = 'paid'     and p_status in ('shipped', 'completed', 'refunded'))
    or (v_order.status = 'reserved' and p_status in ('completed', 'refunded'))
    or (v_order.status = 'shipped'  and p_status in ('shipped', 'completed'))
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
    -- One payment covers every shop in the checkout, so cancel them together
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

  if p_status = 'refunded' then
    update public.products p
    set stock = p.stock + oi.quantity
    from public.order_items oi
    where oi.order_id = p_order_id and oi.product_id = p.id;
  end if;

  update public.orders
  set status = p_status,
      tracking_number = case when p_status = 'shipped' then v_tracking else tracking_number end,
      updated_at = now()
  where id = p_order_id;

  return p_status;
end $$;

-- Who to call about an order: for the shop that owns it and admins.
create or replace function public.order_customer_contacts(p_order_ids uuid[])
returns table (order_id uuid, email text, full_name text, phone text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, u.email::text, p.full_name, p.phone
  from public.orders o
  join auth.users u on u.id = o.user_id
  left join public.profiles p on p.id = o.user_id
  where o.id = any (p_order_ids) and public.can_manage_shop(o.shop_id);
$$;

-- The platform records that it transferred a shop's money. Completed orders only.
create or replace function public.mark_paid_out(p_order_ids uuid[], p_ref text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if nullif(btrim(p_ref), '') is null or length(p_ref) > 100 then
    raise exception 'transfer reference required' using errcode = '22023';
  end if;

  update public.orders
  set paid_out_at = now(), payout_ref = btrim(p_ref)
  where id = any (p_order_ids) and status = 'completed' and paid_out_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ---------- who may call what ----------
revoke all on function public.confirm_checkout_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.confirm_checkout_payment(uuid, text) to service_role;

revoke all on function public.release_checkout(uuid) from public, anon;
grant execute on function public.release_checkout(uuid) to authenticated, service_role;

revoke all on function public.update_order_status(uuid, public.order_status, text) from public, anon;
grant execute on function public.update_order_status(uuid, public.order_status, text) to authenticated;

revoke all on function public.order_customer_contacts(uuid[]) from public, anon;
grant execute on function public.order_customer_contacts(uuid[]) to authenticated;

revoke all on function public.mark_paid_out(uuid[], text) from public, anon;
grant execute on function public.mark_paid_out(uuid[], text) to authenticated;
