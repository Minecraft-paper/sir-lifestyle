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
-- Checkout: a customer orders through place_order only; prices, totals and payment state come from the database.
insert into auth.users(id,email) values ('10000000-0000-4000-8000-000000000004','buyer@rls.example.test');
select set_config('test.product',(select id::text from public.products where price > discount_price and stock >= 2 order by id limit 1),true);
do $$ begin
  if current_setting('test.product',true) is null then raise exception 'No priced product in stock to test checkout with'; end if;
  if has_function_privilege('anon','public.place_order(jsonb,jsonb,text,jsonb)','EXECUTE') then raise exception 'Anonymous checkout allowed'; end if;
  update public.products set stock = 3 where id = current_setting('test.product')::bigint;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
do $$
declare
  pid bigint := current_setting('test.product')::bigint;
  ship jsonb := '{"name":"RLS Buyer","phone":"017 0000-0000","address":"House 1, Road 2","city":"Dhaka","region":"Inside Dhaka city","notes":"Call before coming","extra":"dropped"}';
  stock_before integer; unit numeric; placed text; o public.orders;
begin
  select stock, price - discount_price into stock_before, unit from public.products where id = pid;
  placed := public.place_order(jsonb_build_array(jsonb_build_object('product_id',pid,'qty',2,'price',1)), ship, 'Cash on Delivery', jsonb_build_object('trx_id','FORGED','idempotency_key',gen_random_uuid()));
  select * into o from public.orders where id = placed;
  if o.user_id <> '10000000-0000-4000-8000-000000000004' or o.total <> unit * 2 or o.payment_status <> 'Unpaid'
    or o.payment_details <> '{}'::jsonb or (o.items->0->>'price')::numeric <> unit or o.shipping_address->>'phone' <> '01700000000'
    or o.shipping_address->>'region' <> 'Inside Dhaka city' or o.shipping_address->>'notes' <> 'Call before coming' or o.shipping_address ? 'extra' then
    raise exception 'Checkout trusted browser values';
  end if;
  if (select stock from public.products where id = pid) <> stock_before - 2 then raise exception 'Checkout did not reserve stock'; end if;
  begin
    perform public.place_order(jsonb_build_array(jsonb_build_object('product_id',pid,'qty',1)), ship, 'bKash', jsonb_build_object('idempotency_key',gen_random_uuid()));
    raise exception 'Unavailable payment method accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.place_order(jsonb_build_array(jsonb_build_object('product_id',pid,'qty',2)), ship, 'Cash on Delivery', jsonb_build_object('idempotency_key',gen_random_uuid()));
    raise exception 'Checkout oversold stock';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.place_order(jsonb_build_array(jsonb_build_object('product_id',pid,'qty',1)), '{"name":"","phone":"1","address":"","city":""}', 'Cash on Delivery', jsonb_build_object('idempotency_key',gen_random_uuid()));
    raise exception 'Checkout accepted missing delivery details';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.place_order(jsonb_build_array(jsonb_build_object('product_id',pid,'qty',1)), ship || '{"region":"Mars"}', 'Cash on Delivery', jsonb_build_object('idempotency_key',gen_random_uuid()));
    raise exception 'Checkout accepted an unknown delivery area';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.orders(user_id,total) values ('10000000-0000-4000-8000-000000000004',1);
    raise exception 'Customer inserted an order directly';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Team roles: owners choose developers and merchants; developers choose merchants only;
-- nobody changes an owner or their own role from the browser.
insert into private.staff_bootstrap(email,role) values ('developer@rls.example.test','developer');
insert into auth.users(id,email,email_confirmed_at) values ('10000000-0000-4000-8000-000000000005','developer@rls.example.test',now());
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$ declare changed integer; begin
  if private.current_shop_role() <> 'developer' then raise exception 'Developer assignment failed'; end if;
  if (select count(*) from public.orders) < 2 or (select count(*) from public.profiles) < 5 then raise exception 'Developer cannot see the shop'; end if;
  update public.profiles set role='merchant' where id='10000000-0000-4000-8000-000000000004';
  if (select role from public.profiles where id='10000000-0000-4000-8000-000000000004') <> 'merchant' then raise exception 'Developer could not add a merchant'; end if;
  begin
    update public.profiles set role='owner' where id='10000000-0000-4000-8000-000000000004';
    raise exception 'Developer appointed an owner';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set role='developer' where id='10000000-0000-4000-8000-000000000004';
    raise exception 'Developer appointed a developer';
  exception when insufficient_privilege then null; end;
  update public.profiles set role='customer' where id='10000000-0000-4000-8000-000000000004';
  if (select role from public.profiles where id='10000000-0000-4000-8000-000000000004') <> 'customer' then raise exception 'Developer could not remove a merchant'; end if;
  update public.profiles set role='merchant' where id='10000000-0000-4000-8000-000000000001';
  get diagnostics changed=row_count;
  if changed<>0 then raise exception 'Developer changed an owner'; end if;
  update public.profiles set role='customer' where id='10000000-0000-4000-8000-000000000005';
  get diagnostics changed=row_count;
  if changed<>0 then raise exception 'Developer changed their own role'; end if;
  update public.products set title=title;
  get diagnostics changed=row_count;
  if changed<>20 then raise exception 'Developer inventory access failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ declare changed integer; begin
  update public.profiles set role='developer' where id='10000000-0000-4000-8000-000000000004';
  if (select role from public.profiles where id='10000000-0000-4000-8000-000000000004') <> 'developer' then raise exception 'Owner could not appoint a developer'; end if;
  update public.profiles set role='merchant' where id='10000000-0000-4000-8000-000000000004';
  if (select role from public.profiles where id='10000000-0000-4000-8000-000000000004') <> 'merchant' then raise exception 'Owner could not change a developer to merchant'; end if;
  begin
    update public.profiles set role='owner' where id='10000000-0000-4000-8000-000000000004';
    raise exception 'Owner appointed another owner';
  exception when insufficient_privilege then null; end;
  update public.profiles set role='customer' where id='10000000-0000-4000-8000-000000000004';
  if (select role from public.profiles where id='10000000-0000-4000-8000-000000000004') <> 'customer' then raise exception 'Owner could not remove a merchant'; end if;
  update public.profiles set role='customer' where id='10000000-0000-4000-8000-000000000001';
  get diagnostics changed=row_count;
  if changed<>0 then raise exception 'Owner changed their own role'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$ declare changed integer; begin
  -- merchants see the team (developer, owner, merchants) but not customers, and cannot change it
  if (select count(*) from public.profiles) <> 4 or exists (select 1 from public.profiles where role = 'customer') then raise exception 'Merchant team view is wrong'; end if;
  update public.profiles set role='customer' where id='10000000-0000-4000-8000-000000000002';
  get diagnostics changed=row_count;
  if changed<>0 then raise exception 'Merchant changed the team'; end if;
end $$;
reset role;
rollback;
