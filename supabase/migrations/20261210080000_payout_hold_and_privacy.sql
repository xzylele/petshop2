-- =========================================================
-- 1. Payout hold: a shop's money is transferred only 7 days after its
--    order was completed, the window customers have to report a problem.
--    Admins may refund a completed order until it is paid out.
-- 2. The PromptPay number is readable by signed-in users only (it is on
--    the QR they pay with), not by anonymous visitors.
-- 3. A shop's internal fields (owner, review notes, license file and
--    number, agreement) are readable by that shop and admins only,
--    through my_shop() / managed_shops().
-- =========================================================

-- ---------- 1. payout hold ----------

alter table public.orders add column completed_at timestamptz;

update public.orders set completed_at = updated_at
where status = 'completed' and completed_at is null;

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
    update public.products p
    set stock = p.stock + oi.quantity
    from public.order_items oi
    where oi.order_id = p_order_id and oi.product_id = p.id;
  end if;

  update public.orders
  set status = p_status,
      tracking_number = case when p_status = 'shipped' then v_tracking else tracking_number end,
      completed_at = case when p_status = 'completed' then now() else completed_at end,
      updated_at = now()
  where id = p_order_id;

  return p_status;
end $$;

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
  where id = any (p_order_ids)
    and status = 'completed'
    and paid_out_at is null
    and completed_at <= now() - interval '7 days';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ---------- 2. PromptPay number: signed-in users only ----------

revoke select on public.store_settings from anon;
grant select (id, shipping_fee_satang, max_pending_orders, updated_at) on public.store_settings to anon;

-- ---------- 3. shops: public columns for everyone, the rest via functions ----------

revoke select on public.shops from anon, authenticated;
grant select (
  id, name, slug, description, phone, province, shipping_fee_satang,
  status, pet_license_status, created_at, updated_at
) on public.shops to anon, authenticated;

-- The signed-in user's own shop, every column
create or replace function public.my_shop()
returns setof public.shops
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.shops where owner_id = (select auth.uid()) limit 1;
$$;

-- Shops the caller manages, every column: their own, or all of them for an admin
create or replace function public.managed_shops()
returns setof public.shops
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.shops where public.can_manage_shop(id);
$$;

revoke all on function public.my_shop() from public, anon;
grant execute on function public.my_shop() to authenticated;
revoke all on function public.managed_shops() from public, anon;
grant execute on function public.managed_shops() to authenticated;
