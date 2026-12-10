-- =========================================================
-- Hardening before launch
--
-- 1. Upload limits enforced by Storage itself. The forms already check
--    type and size, but someone calling the API directly could upload any
--    file (a 1 GB video, or an HTML page into the public photo bucket).
-- 2. A shop's license must be a file in its own folder, so a shop can't
--    point its application at another shop's license.
-- =========================================================

update storage.buckets
set file_size_limit = 5 * 1024 * 1024,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id in ('product-images', 'payment-slips');

update storage.buckets
set file_size_limit = 5 * 1024 * 1024,
    allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png']
where id = 'shop-documents';

create or replace function public.guard_shop_license_path()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_end_user()
     and new.pet_license_path is not null
     and new.pet_license_path is distinct from (case when tg_op = 'UPDATE' then old.pet_license_path end)
     and split_part(new.pet_license_path, '/', 1) <> new.id::text then
    raise exception 'license file must be in the shop''s own folder' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger shops_guard_license_path
  before insert or update of pet_license_path on public.shops
  for each row execute function public.guard_shop_license_path();
