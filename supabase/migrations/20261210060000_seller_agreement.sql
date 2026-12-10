-- =========================================================
-- Seller agreement: which version each shop accepted, and when.
-- The time is stamped by the database, so it can't be backdated.
-- A shop must accept when applying; the dashboard asks again when
-- the platform publishes a new version.
-- =========================================================

alter table public.shops
  add column agreement_version text check (agreement_version ~ '^\d{4}-\d{2}-\d{2}$'),
  add column agreement_accepted_at timestamptz;

create or replace function public.stamp_shop_agreement()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.agreement_version is distinct from old.agreement_version then
    if new.agreement_version is null and public.is_end_user() then
      raise exception 'seller agreement required' using errcode = '23514';
    end if;
    new.agreement_accepted_at := case when new.agreement_version is null then null else now() end;
  else
    new.agreement_accepted_at := old.agreement_accepted_at;
  end if;
  return new;
end $$;

create trigger shops_stamp_agreement
  before insert or update on public.shops
  for each row execute function public.stamp_shop_agreement();
