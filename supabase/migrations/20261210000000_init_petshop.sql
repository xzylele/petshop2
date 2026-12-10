-- =========================================================
-- Petshop: initial schema
-- Products cover both live pets (kind = 'pet') and supplies (kind = 'supply').
-- Prices are stored in satang (THB * 100) as integers to avoid rounding errors.
-- =========================================================

create extension if not exists "pgcrypto";

-- ---------- enums ----------
create type public.user_role as enum ('customer', 'admin');
create type public.product_kind as enum ('pet', 'supply');
create type public.pet_sex as enum ('male', 'female', 'unknown');
create type public.order_status as enum (
  'pending',    -- created, waiting for payment
  'paid',
  'reserved',   -- pets: reserved, pay / pick up at store
  'shipped',
  'completed',
  'cancelled',
  'refunded'
);

-- ---------- helpers ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  role public.user_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile row whenever someone signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Used by RLS policies. security definer so it can read profiles without recursion.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Users must not promote themselves to admin
create or replace function public.prevent_role_change()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'only admins can change roles';
  end if;
  return new;
end $$;

create trigger profiles_role_guard before update on public.profiles
  for each row execute function public.prevent_role_change();

-- ---------- catalog ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  kind public.product_kind not null,
  parent_id uuid references public.categories (id) on delete set null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  kind public.product_kind not null,
  name text not null,
  slug text not null unique,
  description text,
  price_satang integer not null check (price_satang >= 0),
  compare_at_satang integer check (compare_at_satang >= 0),
  stock integer not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  search tsvector generated always as (
    to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(description, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_category_idx on public.products (category_id);
create index products_kind_active_idx on public.products (kind, is_active);
create index products_search_idx on public.products using gin (search);

create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  storage_path text not null,   -- path in the "product-images" bucket
  alt text,
  sort_order int not null default 0
);

create index product_images_product_idx on public.product_images (product_id);

-- Extra details for live animals (1:1 with products where kind = 'pet')
create table public.pet_details (
  product_id uuid primary key references public.products (id) on delete cascade,
  species text not null,        -- dog, cat, rabbit, fish ...
  breed text,
  sex public.pet_sex not null default 'unknown',
  birth_date date,
  color text,
  vaccinated boolean not null default false,
  vaccine_notes text,
  microchip_id text,
  has_pedigree boolean not null default false,
  health_notes text
);

-- ---------- customers ----------
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recipient_name text not null,
  phone text not null,
  line1 text not null,
  subdistrict text not null,   -- ตำบล/แขวง
  district text not null,      -- อำเภอ/เขต
  province text not null,
  postal_code text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create index addresses_user_idx on public.addresses (user_id);

create table public.cart_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  quantity integer not null check (quantity > 0),
  added_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- ---------- orders ----------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  status public.order_status not null default 'pending',
  subtotal_satang integer not null check (subtotal_satang >= 0),
  shipping_satang integer not null default 0 check (shipping_satang >= 0),
  total_satang integer not null check (total_satang >= 0),
  shipping_address jsonb,       -- snapshot of the address at checkout
  payment_provider text,        -- 'stripe' | 'omise' | 'store'
  payment_ref text,             -- payment intent / charge id
  tracking_number text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_user_idx on public.orders (user_id, created_at desc);

create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,   -- snapshot
  unit_price_satang integer not null check (unit_price_satang >= 0),
  quantity integer not null check (quantity > 0)
);

create index order_items_order_idx on public.order_items (order_id);

-- ---------- reviews ----------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

-- =========================================================
-- Row Level Security
-- Orders are created and moved to paid/shipped only on the server
-- (Server Action / payment webhook with the secret key), so customers
-- get read-only access to their orders.
-- =========================================================
alter table public.profiles       enable row level security;
alter table public.categories     enable row level security;
alter table public.products       enable row level security;
alter table public.product_images enable row level security;
alter table public.pet_details    enable row level security;
alter table public.addresses      enable row level security;
alter table public.cart_items     enable row level security;
alter table public.orders         enable row level security;
alter table public.order_items    enable row level security;
alter table public.reviews        enable row level security;

-- profiles
create policy "read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.is_admin());
create policy "update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid()) or public.is_admin());

-- catalog: public read, admin write
create policy "public read categories" on public.categories
  for select using (true);
create policy "admin write categories" on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public read active products" on public.products
  for select using (is_active or public.is_admin());
create policy "admin write products" on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public read product images" on public.product_images
  for select using (true);
create policy "admin write product images" on public.product_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "public read pet details" on public.pet_details
  for select using (true);
create policy "admin write pet details" on public.pet_details
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- addresses & cart: owner only
create policy "own addresses" on public.addresses
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own cart" on public.cart_items
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- orders: owner reads, admin manages
create policy "read own orders" on public.orders
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "admin update orders" on public.orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "read own order items" on public.order_items
  for select to authenticated using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = (select auth.uid()) or public.is_admin())
    )
  );

-- reviews: public read, author writes own
create policy "public read reviews" on public.reviews
  for select using (true);
create policy "write own review" on public.reviews
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "edit own review" on public.reviews
  for update to authenticated using (user_id = (select auth.uid()));
create policy "delete own review" on public.reviews
  for delete to authenticated using (user_id = (select auth.uid()) or public.is_admin());

-- =========================================================
-- Storage: public bucket for product photos, admin uploads
-- =========================================================
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "public read product images bucket" on storage.objects
  for select using (bucket_id = 'product-images');
create policy "admin upload product images" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());
create policy "admin update product images" on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and public.is_admin());
create policy "admin delete product images" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());
