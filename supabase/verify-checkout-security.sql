-- Isolated checkout fixtures: all users, products, stock changes and orders roll back.
begin;
select set_config('test.buyer',gen_random_uuid()::text,true);
select set_config('test.other_buyer',gen_random_uuid()::text,true);
select set_config('test.product',(-1-floor(random()*1000000000000)::bigint)::text,true);
insert into auth.users(id,email) values
  (current_setting('test.buyer')::uuid,'checkout-security-'||current_setting('test.buyer')||'@example.test'),
  (current_setting('test.other_buyer')::uuid,'checkout-security-'||current_setting('test.other_buyer')||'@example.test');
insert into public.products(id,title,price,discount_price,stock)
  values(current_setting('test.product')::bigint,'Rollback checkout fixture',100,10,10);

set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.buyer'),true);
do $$
declare
  pid bigint := current_setting('test.product')::bigint;
  ship jsonb := '{"name":"Fixture Buyer","phone":"01700000000","address":"House 1, Road 2","city":"Dhaka","region":"Inside Dhaka city"}';
  items jsonb;
  key uuid := gen_random_uuid();
  placed text;
  retry text;
  order_row public.orders;
begin
  items := jsonb_build_array(jsonb_build_object('product_id',pid,'qty',1,'price',1));
  placed := public.place_order(items,ship,'Cash on Delivery',jsonb_build_object('idempotency_key',key,'trx_id','FORGED','paid',true));
  retry := public.place_order(items,ship,'Cash on Delivery',jsonb_build_object('idempotency_key',key));
  if retry<>placed then raise exception 'Retry created a second order'; end if;
  select * into order_row from public.orders where id=placed;
  if order_row.user_id<>current_setting('test.buyer')::uuid or order_row.total<>90 or order_row.payment_status<>'Unpaid'
    or order_row.payment_details<>'{}'::jsonb or order_row.checkout_key<>key or (order_row.items->0->>'price')::numeric<>90 then
    raise exception 'Checkout trusted client prices, ownership or payment state';
  end if;
  if (select stock from public.products where id=pid)<>9 then raise exception 'Retry reserved stock twice'; end if;
  if (select count(*) from public.orders where user_id=current_setting('test.buyer')::uuid)<>1 then raise exception 'Duplicate order'; end if;
  begin
    perform public.place_order(items,ship,'Cash on Delivery','{}');
    raise exception 'Missing retry key accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.place_order(items,ship,'Cash on Delivery','{"idempotency_key":"bad"}');
    raise exception 'Malformed retry key accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.place_order(items,ship,'bKash',jsonb_build_object('idempotency_key',gen_random_uuid()));
    raise exception 'Unavailable online payment accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.place_order(jsonb_build_array(jsonb_build_object('product_id',pid,'qty',11)),ship,'Cash on Delivery',jsonb_build_object('idempotency_key',gen_random_uuid()));
    raise exception 'Stock oversold';
  exception when invalid_parameter_value then null; end;
  for i in 1..4 loop
    perform public.place_order(items,ship,'Cash on Delivery',jsonb_build_object('idempotency_key',gen_random_uuid()));
  end loop;
  -- A successful retry works even once the hourly cap is reached.
  if public.place_order(items,ship,'Cash on Delivery',jsonb_build_object('idempotency_key',key))<>placed then raise exception 'Retry blocked by rate cap'; end if;
  begin
    perform public.place_order(items,ship,'Cash on Delivery',jsonb_build_object('idempotency_key',gen_random_uuid()));
    raise exception 'Hourly cap bypassed';
  exception when invalid_parameter_value then null; end;
  if (select count(*) from public.orders where user_id=current_setting('test.buyer')::uuid)<>5 then raise exception 'Hourly cap changed orders'; end if;
  if (select stock from public.products where id=pid)<>5 then raise exception 'Failed order changed stock'; end if;
  if has_function_privilege('anon','public.place_order(jsonb,jsonb,text,jsonb)','EXECUTE') then raise exception 'Anonymous checkout allowed'; end if;
  if has_column_privilege('authenticated','public.orders','checkout_key','UPDATE') then raise exception 'Customer can change retry key directly'; end if;
  perform set_config('test.key',key::text,true);
  perform set_config('test.placed',placed,true);
end $$;

select set_config('request.jwt.claim.sub',current_setting('test.other_buyer'),true);
do $$
declare placed text;
begin
  if exists(select 1 from public.orders where id=current_setting('test.placed')) then raise exception 'Customer can see another customer order'; end if;
  placed := public.place_order(
    jsonb_build_array(jsonb_build_object('product_id',current_setting('test.product')::bigint,'qty',1)),
    '{"name":"Other Buyer","phone":"01700000001","address":"House 2, Road 3","city":"Dhaka","region":"Inside Dhaka city"}',
    'Cash on Delivery',jsonb_build_object('idempotency_key',current_setting('test.key')));
  if placed=current_setting('test.placed') then raise exception 'Retry key leaked another customer order'; end if;
end $$;
reset role;
select 'Checkout security checks passed; fixtures rolled back.' as result;
rollback;
