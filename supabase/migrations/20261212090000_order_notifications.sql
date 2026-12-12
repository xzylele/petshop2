-- =========================================================
-- In-site notifications about orders (kind 'order').
--
-- One trigger watches orders, so the payment and status functions stay as
-- they are:
--   slip submitted          -> admins
--   slip rejected           -> buyer
--   payment confirmed       -> buyer, and each shop for its own order
--   shipped / new tracking  -> buyer
--   cancelled (not by the buyer themselves) -> buyer
--   refunded                -> buyer and the shop
--
-- A checkout with several shops is several orders paid together, so the
-- messages about the payment are sent once per checkout.
-- =========================================================

create or replace function public.notify_order_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- A slip is waiting for review
  insert into public.notifications (user_id, kind, title, body, link)
  select p.id, 'order', 'มีสลิปรอตรวจ',
         'ยอด ฿' || to_char(c.due / 100.0, 'FM999,999,990.00'), '/admin/payments'
  from (
    select n.checkout_id, sum(n.amount_due_satang) as due
    from new_rows n join old_rows o on o.id = n.id
    where n.status = 'pending' and o.slip_submitted_at is null and n.slip_submitted_at is not null
    group by n.checkout_id
  ) c
  cross join public.profiles p
  where p.role = 'admin';

  -- The slip was wrong
  insert into public.notifications (user_id, kind, title, body, link)
  select distinct n.user_id, 'order', 'สลิปไม่ผ่าน กรุณาส่งใหม่ภายใน 30 นาที',
         left(n.slip_note, 1000), '/checkout/pay?checkout=' || n.checkout_id
  from new_rows n join old_rows o on o.id = n.id
  where n.status = 'pending' and o.slip_submitted_at is not null and n.slip_submitted_at is null
    and n.slip_note is not null;

  -- Payment confirmed: the buyer
  insert into public.notifications (user_id, kind, title, body, link)
  select n.user_id, 'order', 'ยืนยันการชำระเงินแล้ว',
         'ยอด ฿' || to_char(sum(n.amount_due_satang) / 100.0, 'FM999,999,990.00') || ' ร้านค้าได้รับคำสั่งซื้อแล้ว',
         '/account/orders'
  from new_rows n join old_rows o on o.id = n.id
  where o.status = 'pending' and n.status in ('paid', 'reserved')
  group by n.checkout_id, n.user_id;

  -- Payment confirmed: each shop
  insert into public.notifications (user_id, kind, title, body, link)
  select s.owner_id, 'order',
         case when n.status = 'reserved' then 'มีการจองสัตว์เลี้ยงใหม่' else 'มีคำสั่งซื้อใหม่ เตรียมจัดส่ง' end,
         'คำสั่งซื้อ ' || upper(left(n.id::text, 8)) || ' ยอด ฿' || to_char(n.total_satang / 100.0, 'FM999,999,990.00'),
         '/seller/orders/' || n.id
  from new_rows n join old_rows o on o.id = n.id
  join public.shops s on s.id = n.shop_id
  where o.status = 'pending' and n.status in ('paid', 'reserved') and s.owner_id is not null;

  -- Shipped, or the tracking number changed
  insert into public.notifications (user_id, kind, title, body, link)
  select n.user_id, 'order', 'ร้านจัดส่งสินค้าแล้ว',
         'คำสั่งซื้อ ' || upper(left(n.id::text, 8)) || coalesce(' เลขพัสดุ ' || n.tracking_number, ''),
         '/account/orders'
  from new_rows n join old_rows o on o.id = n.id
  where n.status = 'shipped'
    and (o.status <> 'shipped' or o.tracking_number is distinct from n.tracking_number);

  -- Cancelled by someone else, or the payment time ran out
  insert into public.notifications (user_id, kind, title, body, link)
  select distinct n.user_id, 'order', 'คำสั่งซื้อถูกยกเลิก',
         'ไม่ได้ชำระเงินในเวลาที่กำหนด หรือทีมงานยกเลิก สั่งซื้อใหม่ได้', '/account/orders'
  from new_rows n join old_rows o on o.id = n.id
  where o.status = 'pending' and n.status = 'cancelled' and n.user_id is distinct from auth.uid();

  -- Refunded: the buyer and the shop
  insert into public.notifications (user_id, kind, title, body, link)
  select r.user_id, 'order', 'คำสั่งซื้อถูกคืนเงิน',
         'คำสั่งซื้อ ' || upper(left(n.id::text, 8)) || ' ยอด ฿' || to_char(n.amount_due_satang / 100.0, 'FM999,999,990.00'),
         r.link
  from new_rows n join old_rows o on o.id = n.id
  left join public.shops s on s.id = n.shop_id
  cross join lateral (values
    (n.user_id, '/account/orders'),
    (s.owner_id, '/seller/orders/' || n.id)
  ) as r(user_id, link)
  where o.status <> 'refunded' and n.status = 'refunded' and r.user_id is not null;

  return null;
end $$;

revoke all on function public.notify_order_changes() from public, anon, authenticated;

create trigger orders_notify
  after update on public.orders
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.notify_order_changes();
