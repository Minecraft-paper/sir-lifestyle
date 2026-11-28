-- Merchants can see who is on the shop team (developers, owners and merchants) in the portal's
-- Team tab, but not customers' profiles. Seeing the team gives no power to change it: role changes
-- stay with owners (merchants only) and developers (owners and merchants).
drop policy profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (select private.current_shop_role()) in ('developer','owner')
    or ((select private.current_shop_role()) = 'merchant' and role in ('developer','owner','merchant'))
  );
