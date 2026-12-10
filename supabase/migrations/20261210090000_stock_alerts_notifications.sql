-- =========================================================
-- In-site notifications + "tell me when it's back in stock"
--
-- notifications: one row per message to a user (bell in the header).
--   Written only by the database (triggers / security definer functions),
--   so nobody can send fake messages to someone else.
-- stock_alerts: a customer waits for a sold-out product. When its stock
--   goes from 0 to above 0, each waiting customer gets a notification and
--   the alert is removed (one-shot).
-- =========================================================

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('back_in_stock', 'complaint', 'order', 'system')),
  title text not null check (char_length(title) between 1 and 200),
  body text check (char_length(body) <= 1000),
  link text check (link ~ '^/[^/\\]'),   -- same-site path only
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.stock_alerts (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create index stock_alerts_product_idx on public.stock_alerts (product_id);

alter table public.notifications enable row level security;
alter table public.stock_alerts enable row level security;

create policy "read own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "delete own notifications" on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "read own stock alerts" on public.stock_alerts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "delete own stock alerts" on public.stock_alerts
  for delete to authenticated using (user_id = (select auth.uid()));
-- Adding goes through subscribe_stock_alert() (checks and a cap)

revoke insert, update on public.notifications from anon, authenticated;
revoke insert, update on public.stock_alerts from anon, authenticated;

-- ---------- customer actions ----------

create or replace function public.subscribe_stock_alert(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if not exists (
    select 1 from public.products
    where id = p_product_id and is_active and public.shop_sells(shop_id, kind)
  ) then
    raise exception 'product not available' using errcode = 'P0002';
  end if;
  if (select count(*) from public.stock_alerts where user_id = v_user) >= 50 then
    raise exception 'too many stock alerts' using errcode = '53400';
  end if;
  insert into public.stock_alerts (user_id, product_id) values (v_user, p_product_id)
  on conflict do nothing;
end $$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.notifications
  set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.subscribe_stock_alert(uuid) from public, anon;
grant execute on function public.subscribe_stock_alert(uuid) to authenticated;
revoke all on function public.mark_notifications_read(uuid[]) from public, anon;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- ---------- back in stock ----------

create or replace function public.notify_back_in_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_active and new.stock > 0 and (old.stock <= 0 or not old.is_active) then
    insert into public.notifications (user_id, kind, title, body, link)
    select
      a.user_id,
      'back_in_stock',
      left(new.name, 150) || case when new.kind = 'pet' then ' กลับมาให้จองได้แล้ว' else ' กลับมามีของแล้ว' end,
      case when new.kind = 'pet' then 'รีบจองก่อนมีคนตัดหน้า' else 'มีของ ' || new.stock || ' ชิ้น สั่งได้เลย' end,
      '/products/' || new.slug
    from public.stock_alerts a
    where a.product_id = new.id;

    delete from public.stock_alerts where product_id = new.id;
  end if;
  return new;
end $$;

revoke all on function public.notify_back_in_stock() from public, anon, authenticated;

create trigger products_notify_back_in_stock
  after update of stock, is_active on public.products
  for each row execute function public.notify_back_in_stock();
