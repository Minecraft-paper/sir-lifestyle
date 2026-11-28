-- Who chooses whom:
--   Owners add and remove merchants and developers. They cannot change another owner.
--   Developers add and remove merchants only. They can no longer make or change owners or developers.
--   Nobody can change their own role, and owners are only ever assigned privately in the database.
drop policy if exists profiles_owner_assigns_merchants on public.profiles;
drop policy if exists profiles_developer_assigns_staff on public.profiles;

create policy profiles_owner_assigns_staff on public.profiles for update to authenticated
  using ((select private.current_shop_role()) = 'owner' and id <> (select auth.uid()) and role in ('developer','merchant','customer'))
  with check ((select private.current_shop_role()) = 'owner' and id <> (select auth.uid()) and role in ('developer','merchant','customer'));
create policy profiles_developer_assigns_merchants on public.profiles for update to authenticated
  using ((select private.current_shop_role()) = 'developer' and id <> (select auth.uid()) and role in ('merchant','customer'))
  with check ((select private.current_shop_role()) = 'developer' and id <> (select auth.uid()) and role in ('merchant','customer'));
