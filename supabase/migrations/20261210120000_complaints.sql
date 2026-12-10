-- =========================================================
-- Complaints / problem reports
--
-- A signed-in customer opens a complaint, optionally about one of their own
-- orders (the shop is then known). Each complaint is a thread: the customer,
-- the shop involved and admins can reply. Only admins change the status.
-- Everyone involved hears about new complaints, replies and status changes
-- through the in-site notifications (kind 'complaint').
--
-- All writes go through the functions below; nothing is written directly.
-- =========================================================

create type public.complaint_status as enum ('open', 'in_progress', 'resolved', 'closed');

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  shop_id uuid references public.shops (id) on delete set null,
  topic text not null check (topic in (
    'not_received', 'wrong_item', 'damaged', 'pet_health', 'refund', 'shop_conduct', 'website', 'other'
  )),
  subject text not null check (char_length(subject) between 3 and 150),
  status public.complaint_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index complaints_user_idx on public.complaints (user_id, created_at desc);
create index complaints_shop_idx on public.complaints (shop_id, created_at desc) where shop_id is not null;
create index complaints_status_idx on public.complaints (status, updated_at desc);

create table public.complaint_messages (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  author_role text not null check (author_role in ('customer', 'shop', 'admin')),
  body text not null check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default now()
);

create index complaint_messages_thread_idx on public.complaint_messages (complaint_id, created_at);

alter table public.complaints enable row level security;
alter table public.complaint_messages enable row level security;

create policy "people involved read complaints" on public.complaints
  for select to authenticated using (
    user_id = (select auth.uid())
    or public.is_admin()
    or (shop_id is not null and public.can_manage_shop(shop_id))
  );
create policy "people involved read complaint messages" on public.complaint_messages
  for select to authenticated using (
    exists (select 1 from public.complaints c where c.id = complaint_id)
  );

revoke all on public.complaints from anon;
revoke all on public.complaint_messages from anon;
revoke insert, update, delete on public.complaints from authenticated;
revoke insert, update, delete on public.complaint_messages from authenticated;

-- ---------- helpers ----------

create or replace function public.complaint_status_label(p public.complaint_status)
returns text language sql immutable set search_path = '' as $$
  select case p
    when 'open' then 'รอตรวจสอบ'
    when 'in_progress' then 'กำลังดำเนินการ'
    when 'resolved' then 'แก้ไขแล้ว'
    else 'ปิดเรื่อง'
  end
$$;

-- Notify every admin (except whoever caused it)
create or replace function public.notify_admins(p_title text, p_body text, p_link text, p_except uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select id, 'complaint', left(p_title, 200), left(p_body, 1000), p_link
  from public.profiles
  where role = 'admin' and id is distinct from p_except;
$$;

-- Notify the owner of a shop (except whoever caused it)
create or replace function public.notify_shop_owner(p_shop uuid, p_title text, p_body text, p_link text, p_except uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select owner_id, 'complaint', left(p_title, 200), left(p_body, 1000), p_link
  from public.shops
  where id = p_shop and owner_id is not null and owner_id is distinct from p_except;
$$;

revoke all on function public.notify_admins(text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.notify_shop_owner(uuid, text, text, text, uuid) from public, anon, authenticated;

-- ---------- customer opens a complaint ----------

create or replace function public.open_complaint(
  p_topic text,
  p_subject text,
  p_body text,
  p_order_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_shop uuid;
  v_id uuid;
  v_subject text := btrim(p_subject);
  v_body text := btrim(p_body);
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;

  if p_order_id is not null then
    select shop_id into v_shop from public.orders where id = p_order_id and user_id = v_user;
    if not found then
      raise exception 'order not found' using errcode = 'P0002';
    end if;
  end if;

  if (
    select count(*) from public.complaints
    where user_id = v_user and status in ('open', 'in_progress')
  ) >= 5 then
    raise exception 'too many open complaints' using errcode = '53400';
  end if;

  if char_length(v_body) not between 10 and 3000 then
    raise exception 'details length' using errcode = '22023';
  end if;

  insert into public.complaints (user_id, order_id, shop_id, topic, subject)
  values (v_user, p_order_id, v_shop, p_topic, v_subject)
  returning id into v_id;

  insert into public.complaint_messages (complaint_id, author_id, author_role, body)
  values (v_id, v_user, 'customer', v_body);

  perform public.notify_admins('เรื่องร้องเรียนใหม่: ' || v_subject, left(v_body, 200), '/admin/complaints/' || v_id, v_user);
  if v_shop is not null then
    perform public.notify_shop_owner(v_shop, 'ลูกค้าแจ้งปัญหาเกี่ยวกับร้านของคุณ: ' || v_subject, left(v_body, 200), '/seller/complaints/' || v_id, v_user);
  end if;

  return v_id;
end $$;

-- ---------- anyone involved replies ----------

create or replace function public.reply_complaint(p_complaint_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_c public.complaints%rowtype;
  v_role text;
  v_body text := btrim(p_body);
begin
  select * into v_c from public.complaints where id = p_complaint_id for update;
  if not found or v_user is null then
    raise exception 'complaint not found' using errcode = 'P0002';
  end if;

  v_role := case
    when v_c.user_id = v_user then 'customer'
    when public.is_admin() then 'admin'
    when v_c.shop_id is not null and public.can_manage_shop(v_c.shop_id) then 'shop'
  end;
  if v_role is null then
    raise exception 'complaint not found' using errcode = 'P0002';
  end if;
  if v_c.status = 'closed' then
    raise exception 'complaint closed' using errcode = '22023';
  end if;
  if char_length(v_body) not between 1 and 3000 then
    raise exception 'details length' using errcode = '22023';
  end if;
  if (select count(*) from public.complaint_messages where complaint_id = v_c.id) >= 200 then
    raise exception 'too many messages' using errcode = '53400';
  end if;

  insert into public.complaint_messages (complaint_id, author_id, author_role, body)
  values (v_c.id, v_user, v_role, v_body);

  -- A customer writing back on a resolved complaint reopens it
  update public.complaints
  set updated_at = now(),
      status = case when v_role = 'customer' and status = 'resolved' then 'open' else status end,
      resolved_at = case when v_role = 'customer' and status = 'resolved' then null else resolved_at end
  where id = v_c.id;

  if v_role = 'customer' then
    perform public.notify_admins('ลูกค้าตอบกลับ: ' || v_c.subject, left(v_body, 200), '/admin/complaints/' || v_c.id, v_user);
    if v_c.shop_id is not null then
      perform public.notify_shop_owner(v_c.shop_id, 'ลูกค้าตอบกลับ: ' || v_c.subject, left(v_body, 200), '/seller/complaints/' || v_c.id, v_user);
    end if;
  else
    insert into public.notifications (user_id, kind, title, body, link)
    values (
      v_c.user_id, 'complaint',
      left(case when v_role = 'admin' then 'ทีมงานตอบเรื่อง: ' else 'ร้านค้าตอบเรื่อง: ' end || v_c.subject, 200),
      left(v_body, 200),
      '/account/complaints/' || v_c.id
    );
    if v_role = 'shop' then
      perform public.notify_admins('ร้านค้าตอบเรื่อง: ' || v_c.subject, left(v_body, 200), '/admin/complaints/' || v_c.id, v_user);
    elsif v_c.shop_id is not null then
      perform public.notify_shop_owner(v_c.shop_id, 'ทีมงานตอบเรื่อง: ' || v_c.subject, left(v_body, 200), '/seller/complaints/' || v_c.id, v_user);
    end if;
  end if;
end $$;

-- ---------- admins move the status ----------

create or replace function public.set_complaint_status(p_complaint_id uuid, p_status public.complaint_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.complaints%rowtype;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;
  select * into v_c from public.complaints where id = p_complaint_id for update;
  if not found then
    raise exception 'complaint not found' using errcode = 'P0002';
  end if;
  if v_c.status = p_status then
    return;
  end if;

  update public.complaints
  set status = p_status,
      updated_at = now(),
      resolved_at = case when p_status in ('resolved', 'closed') then now() else null end
  where id = v_c.id;

  insert into public.notifications (user_id, kind, title, body, link)
  values (
    v_c.user_id, 'complaint',
    left('เรื่องของคุณ: ' || public.complaint_status_label(p_status), 200),
    left(v_c.subject, 200),
    '/account/complaints/' || v_c.id
  );
  if v_c.shop_id is not null then
    perform public.notify_shop_owner(v_c.shop_id, 'เรื่องร้องเรียน: ' || public.complaint_status_label(p_status), v_c.subject, '/seller/complaints/' || v_c.id, auth.uid());
  end if;
end $$;

revoke all on function public.open_complaint(text, text, text, uuid) from public, anon;
grant execute on function public.open_complaint(text, text, text, uuid) to authenticated;
revoke all on function public.reply_complaint(uuid, text) from public, anon;
grant execute on function public.reply_complaint(uuid, text) to authenticated;
revoke all on function public.set_complaint_status(uuid, public.complaint_status) from public, anon;
grant execute on function public.set_complaint_status(uuid, public.complaint_status) to authenticated;
