-- Role guard only applies to signed-in users and visitors.
-- The SQL Editor, migrations and the service key may set roles
-- (needed to make the first admin, since no admin exists yet).
create or replace function public.prevent_role_change()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and public.is_end_user() then
    raise exception 'only admins can change roles';
  end if;
  return new;
end $$;
