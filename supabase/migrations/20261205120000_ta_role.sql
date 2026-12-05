-- TA role: a helper who views and handles orders (status and payment), and nothing else.
-- Only the shop owner can make someone a TA or remove one. Developers keep choosing merchants only.
-- TAs can see the team, like merchants, but cannot change it. They cannot edit products,
-- categories, photos or settings, and cannot delete orders.

alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('developer','owner','merchant','ta','customer'));
alter table private.staff_bootstrap drop constraint staff_bootstrap_role_check;
alter table private.staff_bootstrap add constraint staff_bootstrap_role_check
  check (role in ('developer','owner','merchant','ta'));

-- merchants and TAs see the team (not customers); owners and developers see every profile
drop policy profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (select private.current_shop_role()) in ('developer','owner')
    or ((select private.current_shop_role()) in ('merchant','ta') and role in ('developer','owner','merchant','ta'))
  );

-- the owner adds and removes developers, merchants and TAs
drop policy profiles_owner_assigns_staff on public.profiles;
create policy profiles_owner_assigns_staff on public.profiles for update to authenticated
  using ((select private.current_shop_role()) = 'owner' and id <> (select auth.uid()) and role in ('developer','merchant','ta','customer'))
  with check ((select private.current_shop_role()) = 'owner' and id <> (select auth.uid()) and role in ('developer','merchant','ta','customer'));

-- TAs read and update orders; deleting orders stays with owners and developers
drop policy orders_staff_read on public.orders;
create policy orders_staff_read on public.orders for select to authenticated
  using ((select private.current_shop_role()) in ('developer','owner','merchant','ta'));
drop policy orders_staff_update on public.orders;
create policy orders_staff_update on public.orders for update to authenticated
  using ((select private.current_shop_role()) in ('developer','owner','merchant','ta'))
  with check ((select private.current_shop_role()) in ('developer','owner','merchant','ta'));
