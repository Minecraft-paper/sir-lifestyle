-- Isolated accounts; all changes roll back, and no Auth email API is called.
begin;
select set_config('test.customer_a',gen_random_uuid()::text,true);
select set_config('test.customer_b',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data) values
  (current_setting('test.customer_a')::uuid,'security-'||current_setting('test.customer_a')||'@example.test','{"role":"owner"}'),
  (current_setting('test.customer_b')::uuid,'security-'||current_setting('test.customer_b')||'@example.test','{}');
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.customer_a'),true);
do $$ declare changed integer; begin
  if private.current_shop_role()<>'customer' then raise exception 'User metadata assigned a staff role'; end if;
  if exists(select 1 from public.profiles where id=current_setting('test.customer_b')::uuid) then raise exception 'Another customer profile was visible'; end if;
  update public.profiles set role='owner' where id=current_setting('test.customer_a')::uuid;
  get diagnostics changed=row_count;
  if changed<>0 then raise exception 'Customer changed their role'; end if;
  if has_table_privilege('authenticated','public.integration_tokens','SELECT') then raise exception 'Integration secrets were readable'; end if;
  begin
    insert into public.products(title,price,stock) values('Forbidden security fixture',1,1);
    raise exception 'Customer changed inventory';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects(bucket_id,name) values('product-images','security-fixture-'||gen_random_uuid()||'.jpg');
    raise exception 'Customer uploaded a shop photo';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if has_table_privilege('anon','public.profiles','SELECT') or has_table_privilege('anon','public.orders','SELECT') then raise exception 'Anonymous customer data access'; end if;
end $$;
select 'Customer profile, role and photo isolation passed; fixtures rolled back.' as result;
rollback;
