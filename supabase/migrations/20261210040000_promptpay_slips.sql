-- =========================================================
-- PromptPay QR + slip, checked by an admin (replaces Stripe)
--
-- The customer transfers the checkout total to the platform's PromptPay,
-- uploads the slip, and an admin confirms the money arrived. Then every
-- order in the checkout becomes paid (or reserved, for pet deposits).
--
-- Unpaid checkouts hold stock for 30 minutes (expires_at). A checkout with
-- a slip waiting for review never expires. Expired ones are released by
-- release_expired_checkouts() after a further 30 minutes of grace, so a
-- customer who paid at the last minute still has time to upload the slip.
-- =========================================================

-- Where customers pay: a phone number (10 digits), national ID or tax ID
-- (13), or e-wallet ID (15). Shown on the QR page.
alter table public.store_settings
  add column promptpay_id text check (promptpay_id ~ '^(0[0-9]{9}|[0-9]{13}|[0-9]{15})$'),
  add column promptpay_name text check (char_length(promptpay_name) between 1 and 100);

alter table public.orders
  add column slip_path text,               -- file in the private "payment-slips" bucket
  add column slip_submitted_at timestamptz, -- set while the slip waits for an admin
  add column slip_note text;               -- why the last slip was rejected

create index orders_slip_review_idx on public.orders (slip_submitted_at)
  where status = 'pending' and slip_submitted_at is not null;

-- ---------------------------------------------------------
-- Slip files: <user id>/<checkout id>/<file>. The customer and admins only.
-- ---------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('payment-slips', 'payment-slips', false)
on conflict (id) do nothing;

create policy "own or admin read payment slips" on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-slips'
         and (split_part(name, '/', 1) = (select auth.uid())::text or public.is_admin()));
create policy "upload own payment slips" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'payment-slips' and split_part(name, '/', 1) = (select auth.uid())::text);

-- ---------------------------------------------------------
-- Stock release without the caller check, for internal use.
-- release_checkout() keeps the check and calls this.
-- ---------------------------------------------------------
create or replace function public.release_checkout_now(p_checkout_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Lock before touching stock, so a confirmation can't land halfway through
  perform 1 from public.orders
  where checkout_id = p_checkout_id and status = 'pending'
  for update;

  update public.products p
  set stock = p.stock + oi.quantity
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.checkout_id = p_checkout_id and o.status = 'pending' and oi.product_id = p.id;

  update public.orders set status = 'cancelled', expires_at = null, updated_at = now()
  where checkout_id = p_checkout_id and status = 'pending';
end $$;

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

  perform public.release_checkout_now(p_checkout_id);
end $$;

-- Gives back stock held by checkouts that ran out of time without a slip.
-- Safe for anyone to call: it only touches checkouts that are past due.
create or replace function public.release_expired_checkouts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_checkout uuid;
  v_count integer := 0;
begin
  for v_checkout in
    select distinct checkout_id from public.orders
    where status = 'pending'
      and slip_submitted_at is null
      and expires_at < now() - interval '30 minutes'
  loop
    perform public.release_checkout_now(v_checkout);
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- ---------------------------------------------------------
-- Customer: attach the uploaded slip to their unpaid checkout.
-- ---------------------------------------------------------
create or replace function public.submit_payment_slip(p_checkout_id uuid, p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if split_part(p_path, '/', 1) <> v_user::text or split_part(p_path, '/', 2) <> p_checkout_id::text then
    raise exception 'bad slip path' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'payment-slips' and name = p_path) then
    raise exception 'slip not uploaded' using errcode = '22023';
  end if;

  perform 1 from public.orders
  where checkout_id = p_checkout_id and user_id = v_user and status = 'pending'
  for update;
  if not found then
    raise exception 'checkout is not waiting for payment' using errcode = 'P0002';
  end if;

  update public.orders
  set slip_path = p_path, slip_submitted_at = now(), slip_note = null, expires_at = null, updated_at = now()
  where checkout_id = p_checkout_id and status = 'pending';
end $$;

-- ---------------------------------------------------------
-- Admin: the money is in the account. Marks the checkout paid.
-- Returns how many orders were confirmed.
-- ---------------------------------------------------------
create or replace function public.confirm_checkout_payment(p_checkout_id uuid, p_payment_ref text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if auth.role() <> 'service_role' and not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;

  update public.orders o set
    status = case
      when exists (select 1 from public.order_items oi where oi.order_id = o.id and oi.is_deposit)
        then 'reserved'::public.order_status
      else 'paid'::public.order_status
    end,
    payment_provider = 'promptpay',
    payment_ref = left(p_payment_ref, 100),
    paid_at = now(),
    expires_at = null,
    slip_submitted_at = null,
    updated_at = now()
  where o.checkout_id = p_checkout_id and o.status = 'pending';

  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ---------------------------------------------------------
-- Admin: the slip is wrong. The customer sees the reason and gets
-- another 30 minutes to upload a correct one.
-- ---------------------------------------------------------
create or replace function public.reject_payment_slip(p_checkout_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := nullif(btrim(p_note), '');
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if v_note is null or length(v_note) > 500 then
    raise exception 'reason required' using errcode = '22023';
  end if;

  update public.orders
  set slip_submitted_at = null, slip_note = v_note, expires_at = now() + interval '30 minutes', updated_at = now()
  where checkout_id = p_checkout_id and status = 'pending' and slip_submitted_at is not null;
  if not found then
    raise exception 'no slip waiting for review' using errcode = 'P0002';
  end if;
end $$;

revoke all on function public.release_checkout_now(uuid) from public, anon, authenticated;

revoke all on function public.release_expired_checkouts() from public, anon;
grant execute on function public.release_expired_checkouts() to authenticated, service_role;

revoke all on function public.submit_payment_slip(uuid, text) from public, anon;
grant execute on function public.submit_payment_slip(uuid, text) to authenticated;

revoke all on function public.confirm_checkout_payment(uuid, text) from public, anon;
grant execute on function public.confirm_checkout_payment(uuid, text) to authenticated, service_role;

revoke all on function public.reject_payment_slip(uuid, text) from public, anon;
grant execute on function public.reject_payment_slip(uuid, text) to authenticated;
