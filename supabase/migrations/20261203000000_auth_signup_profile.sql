-- Account provisioning: every auth.users row gets a matching public.profiles
-- row at signup, so the console never meets an account without a profile.
-- The function is security definer with a pinned search_path and only ever
-- inserts into public.profiles; it cannot be invoked with another user's id
-- because it fires solely from the auth.users insert trigger.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, updated_at)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''),
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Self-service fallback for profile creation (e.g. accounts created before
-- this trigger existed). Users may only ever insert their own row.
drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);
