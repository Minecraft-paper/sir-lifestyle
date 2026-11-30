-- Serialise each customer's checkout attempts before counting recent orders.
-- A retry key is scoped to its authenticated customer and never marks an order paid.
alter table public.orders add column checkout_key uuid;
create unique index orders_customer_checkout_key on public.orders(user_id,checkout_key) where checkout_key is not null;

create or replace function public.place_order(
  p_items jsonb,
  p_shipping jsonb,
  p_payment_method text default 'Cash on Delivery',
  p_payment_details jsonb default '{}'::jsonb
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  buyer uuid := (select auth.uid());
  attempt uuid;
  wanted record;
  item record;
  unit numeric(12,2);
  lines jsonb := '[]'::jsonb;
  order_total numeric(12,2) := 0;
  phone text;
  ship jsonb;
  new_order text;
begin
  if buyer is null then
    raise exception 'Please sign in to place your order.' using errcode = '42501';
  end if;
  if coalesce(p_payment_details->>'idempotency_key','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    raise exception 'Refresh checkout and try again.' using errcode = '22023';
  end if;
  attempt := (p_payment_details->>'idempotency_key')::uuid;
  -- Transaction-scoped per-customer lock covers retry lookup, hourly cap and insertion.
  perform pg_catalog.pg_advisory_xact_lock(782830, pg_catalog.hashtext(buyer::text));
  select o.id into new_order from public.orders o where o.user_id=buyer and o.checkout_key=attempt;
  if found then return new_order; end if;

  if p_payment_method is distinct from 'Cash on Delivery' then
    raise exception 'Only Cash on Delivery is available right now.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'Your cart is empty.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_shipping) is distinct from 'object' then
    raise exception 'Enter your delivery details.' using errcode = '22023';
  end if;
  phone := regexp_replace(coalesce(p_shipping->>'phone',''), '[\s()-]', '', 'g');
  ship := jsonb_build_object(
    'name', left(btrim(coalesce(p_shipping->>'name','')), 100),
    'phone', left(phone, 16),
    'address', left(btrim(coalesce(p_shipping->>'address','')), 500),
    'city', left(btrim(coalesce(p_shipping->>'city','')), 80),
    'region', btrim(coalesce(p_shipping->>'region','')),
    'notes', left(btrim(coalesce(p_shipping->>'notes','')), 500)
  );
  if ship->>'name' = '' or ship->>'address' = '' or ship->>'city' = '' then
    raise exception 'Enter your name, address and city.' using errcode = '22023';
  end if;
  if ship->>'region' not in ('Inside Dhaka city','Outside Dhaka city') then
    raise exception 'Choose your delivery area.' using errcode = '22023';
  end if;
  if phone !~ '^\+?[0-9]{10,15}$' then
    raise exception 'Enter a valid mobile number.' using errcode = '22023';
  end if;
  if (select count(*) from public.orders o where o.user_id = buyer and o.created_at > now() - interval '1 hour') >= 5 then
    raise exception 'You have placed several orders in the last hour. Please contact the shop to order more.' using errcode = '22023';
  end if;

  -- Product locks still protect stock across different customers, in a consistent order.
  for wanted in
    select (e->>'product_id')::bigint as product_id, sum((e->>'qty')::integer)::integer as qty
    from jsonb_array_elements(p_items) e group by 1 order by 1
  loop
    select p.id, p.title, p.price, p.discount_price, p.stock into item
      from public.products p where p.id = wanted.product_id for update;
    if not found then
      raise exception 'An item in your cart is no longer sold. Please remove it and try again.' using errcode = '22023';
    end if;
    if wanted.qty is null or wanted.qty not between 1 and 99 then
      raise exception 'Choose a quantity between 1 and 99.' using errcode = '22023';
    end if;
    unit := item.price - item.discount_price;
    if unit is null or unit <= 0 then
      raise exception '"%" needs its price confirmed by the shop before ordering.', item.title using errcode = '22023';
    end if;
    if item.stock is null or item.stock < wanted.qty then
      raise exception 'Not enough stock of "%". Please update your cart.', item.title using errcode = '22023';
    end if;
    update public.products set stock = stock - wanted.qty where id = item.id;
    lines := lines || jsonb_build_array(jsonb_build_object('product_id', item.id, 'title', item.title, 'qty', wanted.qty, 'price', unit));
    order_total := order_total + unit * wanted.qty;
  end loop;

  insert into public.orders(user_id, items, shipping_address, total, payment_method, payment_status, payment_details,checkout_key)
    values (buyer, lines, ship, order_total, 'Cash on Delivery', 'Unpaid', '{}'::jsonb,attempt)
    returning id into new_order;
  return new_order;
end;
$$;
revoke all on function public.place_order(jsonb,jsonb,text,jsonb) from public, anon, authenticated;
grant execute on function public.place_order(jsonb,jsonb,text,jsonb) to authenticated;
