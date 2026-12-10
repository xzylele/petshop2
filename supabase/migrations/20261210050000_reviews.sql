-- =========================================================
-- Product reviews: verified buyers only + public display names
--
-- Builds on public.reviews from 20261210000000_init_petshop.sql:
--   - Only customers with a completed order containing the product may
--     write or edit a review (one review per user per product).
--   - Authors and admins can delete a review.
--   - product_reviews() exposes a safe display name without opening
--     public.profiles (phone, role) or auth.users (full email) to anon.
-- =========================================================

alter table public.reviews
  add column if not exists updated_at timestamptz not null default now();

alter table public.reviews
  drop constraint if exists reviews_body_length;

alter table public.reviews
  add constraint reviews_body_length check (body is null or char_length(body) <= 1000);

drop trigger if exists reviews_updated_at on public.reviews;
create trigger reviews_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

create index if not exists reviews_product_idx on public.reviews (product_id, created_at desc);
create index if not exists reviews_user_idx on public.reviews (user_id);

-- True when the signed-in customer has received (status = 'completed') this product.
create or replace function public.can_review_product(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.user_id = (select auth.uid())
      and o.status = 'completed'
      and oi.product_id = p_product_id
  );
$$;

revoke all on function public.can_review_product(uuid) from public, anon;
grant execute on function public.can_review_product(uuid) to authenticated;

drop policy if exists "write own review" on public.reviews;
drop policy if exists "edit own review" on public.reviews;

create policy "write own review" on public.reviews
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_review_product(product_id));

create policy "edit own review" on public.reviews
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.can_review_product(product_id));

-- Public listing for a product page: masks email fallback so customer emails stay private.
create or replace function public.product_reviews(p_product_id uuid)
returns table (
  id uuid,
  author_name text,
  rating smallint,
  body text,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    coalesce(
      nullif(btrim(p.full_name), ''),
      case
        when u.email is not null and char_length(split_part(u.email, '@', 1)) > 2
          then left(split_part(u.email, '@', 1), 2) || '***'
        when u.email is not null
          then left(split_part(u.email, '@', 1), 1) || '***'
        else null
      end,
      'ลูกค้า'
    ) as author_name,
    r.rating,
    r.body,
    r.created_at,
    r.updated_at
  from public.reviews r
  left join public.profiles p on p.id = r.user_id
  left join auth.users u on u.id = r.user_id
  where r.product_id = p_product_id
  order by r.created_at desc
  limit 100;
$$;

revoke all on function public.product_reviews(uuid) from public;
grant execute on function public.product_reviews(uuid) to anon, authenticated;
