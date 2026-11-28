-- Developer role: the people who build and maintain the shop.
-- Developers have every owner power, and they can also make people owners or merchants.
-- Owners can make people merchants and remove merchants, but can no longer change another owner
-- or a developer. Nobody can make anyone a developer from the browser: developer access is
-- assigned privately in the database (never in this public repository), like the first owner.

alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('developer','owner','merchant','customer'));
alter table private.staff_bootstrap drop constraint staff_bootstrap_role_check;
alter table private.staff_bootstrap add constraint staff_bootstrap_role_check
  check (role in ('developer','owner','merchant'));

-- who can see the team, and who can change whose role
drop policy profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.current_shop_role()) in ('developer','owner'));

drop policy profiles_assign_merchant on public.profiles;
create policy profiles_owner_assigns_merchants on public.profiles for update to authenticated
  using ((select private.current_shop_role()) = 'owner' and id <> (select auth.uid()) and role in ('merchant','customer'))
  with check ((select private.current_shop_role()) = 'owner' and id <> (select auth.uid()) and role in ('merchant','customer'));
create policy profiles_developer_assigns_staff on public.profiles for update to authenticated
  using ((select private.current_shop_role()) = 'developer' and id <> (select auth.uid()) and role in ('owner','merchant','customer'))
  with check ((select private.current_shop_role()) = 'developer' and id <> (select auth.uid()) and role in ('owner','merchant','customer'));

-- staff access now includes developers
drop policy categories_staff_write on public.categories;
create policy categories_staff_write on public.categories for all to authenticated
  using ((select private.current_shop_role()) in ('developer','owner','merchant'))
  with check ((select private.current_shop_role()) in ('developer','owner','merchant'));
drop policy products_staff_write on public.products;
create policy products_staff_write on public.products for all to authenticated
  using ((select private.current_shop_role()) in ('developer','owner','merchant'))
  with check ((select private.current_shop_role()) in ('developer','owner','merchant'));

drop policy orders_staff_read on public.orders;
create policy orders_staff_read on public.orders for select to authenticated
  using ((select private.current_shop_role()) in ('developer','owner','merchant'));
drop policy orders_staff_update on public.orders;
create policy orders_staff_update on public.orders for update to authenticated
  using ((select private.current_shop_role()) in ('developer','owner','merchant'))
  with check ((select private.current_shop_role()) in ('developer','owner','merchant'));
drop policy orders_owner_delete on public.orders;
create policy orders_owner_delete on public.orders for delete to authenticated
  using ((select private.current_shop_role()) in ('developer','owner'));

drop policy product_photos_staff_insert on storage.objects;
create policy product_photos_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select private.current_shop_role()) in ('developer','owner','merchant'));
drop policy product_photos_staff_update on storage.objects;
create policy product_photos_staff_update on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select private.current_shop_role()) in ('developer','owner','merchant'))
  with check (bucket_id = 'product-images' and (select private.current_shop_role()) in ('developer','owner','merchant'));
drop policy product_photos_staff_delete on storage.objects;
create policy product_photos_staff_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select private.current_shop_role()) in ('developer','owner','merchant'));

create or replace function public.delete_category(p_name text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if coalesce(private.current_shop_role(),'') not in ('developer','owner','merchant') then
    raise exception 'Staff access required' using errcode = '42501';
  end if;
  update public.products set category = null where category = p_name;
  delete from public.categories where name = p_name;
end;
$$;
create or replace function public.purge_closed_orders() returns integer
language plpgsql security invoker set search_path = '' as $$
declare removed integer;
begin
  if coalesce(private.current_shop_role(),'') not in ('developer','owner') then
    raise exception 'Owner access required' using errcode = '42501';
  end if;
  delete from public.orders where status in ('Delivered','Cancelled');
  get diagnostics removed = row_count;
  return removed;
end;
$$;
