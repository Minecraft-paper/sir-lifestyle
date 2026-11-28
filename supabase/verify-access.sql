-- Isolated fixtures are rolled back, including Auth users. No messages are sent.
begin;
insert into private.staff_bootstrap(email,role) values ('owner@rls.example.test','owner'),('merchant@rls.example.test','merchant');
insert into auth.users(id,email,raw_user_meta_data) values
  ('10000000-0000-4000-8000-000000000001','owner@rls.example.test','{}'),
  ('10000000-0000-4000-8000-000000000002','customer@rls.example.test','{"role":"owner"}');
insert into auth.users(id,email,email_confirmed_at) values
  ('10000000-0000-4000-8000-000000000003','merchant@rls.example.test',now());
do $$ begin
  if (select role from public.profiles where id='10000000-0000-4000-8000-000000000001') <> 'customer' then raise exception 'Unverified email granted staff access'; end if;
end $$;
update auth.users set email_confirmed_at=now() where id='10000000-0000-4000-8000-000000000001';
insert into public.orders(id,user_id,total) values
  ('RLS-OWN','10000000-0000-4000-8000-000000000002',5000),
  ('RLS-OTHER','10000000-0000-4000-8000-000000000001',7000);

set local role anon;
do $$ begin
  if (select count(*) from public.products) <> 20 then raise exception 'Public catalogue unavailable'; end if;
  if has_table_privilege('anon','public.profiles','SELECT') or has_table_privilege('anon','public.orders','SELECT') then raise exception 'Anonymous customer data exposed'; end if;
  if has_table_privilege('anon','public.products','INSERT') then raise exception 'Anonymous inventory write allowed'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$ declare changed integer; begin
  if private.current_shop_role() <> 'customer' then raise exception 'User metadata escalated role'; end if;
  if (select count(*) from public.profiles) <> 1 or (select count(*) from public.orders) <> 1 then raise exception 'Customer isolation failed'; end if;
  if has_column_privilege('authenticated','public.orders','user_id','UPDATE') then raise exception 'Order ownership is writable'; end if;
  if has_table_privilege('authenticated','public.integration_tokens','SELECT') then raise exception 'Private integration values exposed'; end if;
  update public.profiles set role='owner' where id='10000000-0000-4000-8000-000000000002';
  get diagnostics changed=row_count;
  if changed<>0 then raise exception 'Customer escalated role'; end if;
  begin
    insert into public.products(title) values ('RLS forbidden write');
    raise exception 'Customer changed inventory';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$ declare changed integer; begin
  if private.current_shop_role() <> 'merchant' or (select count(*) from public.orders) <> 2 then raise exception 'Merchant access failed'; end if;
  update public.products set title=title;
  get diagnostics changed=row_count;
  if changed<>20 then raise exception 'Merchant inventory access failed'; end if;
  begin
    perform public.purge_closed_orders();
    raise exception 'Merchant acquired owner-only access';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ begin
  if private.current_shop_role() <> 'owner' or (select count(*) from public.profiles) <> 3 then raise exception 'Owner access failed'; end if;
  update public.profiles set role='merchant' where id='10000000-0000-4000-8000-000000000002';
  if (select role from public.profiles where id='10000000-0000-4000-8000-000000000002') <> 'merchant' then raise exception 'Owner team management failed'; end if;
end $$;
reset role;
rollback;
