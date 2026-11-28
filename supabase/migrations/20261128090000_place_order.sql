-- Checkout: signed-in customers place Cash on Delivery orders through this one function.
-- The browser only says which products and how many. Prices, discounts, stock and the total are read
-- from the database, stock is reserved in the same transaction, and the order is always created
-- for the signed-in customer as unpaid. Customers still have no direct insert access to orders.
-- The delivery address keeps name, phone, address, city, delivery area (region) and optional notes.
create function public.place_order(
  p_items jsonb,
  p_shipping jsonb,
  p_payment_method text default 'Cash on Delivery',
  p_payment_details jsonb default '{}'::jsonb
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  buyer uuid := (select auth.uid());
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
  -- bKash and Nagad are not offered at checkout yet; their details are never trusted from the browser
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

  -- the same product listed twice counts once; rows are locked in id order so two checkouts never deadlock
  for wanted in
    select (e->>'product_id')::bigint as product_id, sum((e->>'qty')::integer)::integer as qty
    from jsonb_array_elements(p_items) e
    group by 1 order by 1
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
    if unit <= 0 then
      raise exception '"%" needs its price confirmed by the shop before ordering.', item.title using errcode = '22023';
    end if;
    if item.stock < wanted.qty then
      if item.stock = 0 then
        raise exception '"%" has just sold out.', item.title using errcode = '22023';
      end if;
      raise exception 'Only % of "%" left.', item.stock, item.title using errcode = '22023';
    end if;
    update public.products set stock = stock - wanted.qty where id = item.id;
    lines := lines || jsonb_build_array(jsonb_build_object('product_id', item.id, 'title', item.title, 'qty', wanted.qty, 'price', unit));
    order_total := order_total + unit * wanted.qty;
  end loop;

  insert into public.orders(user_id, items, shipping_address, total, payment_method, payment_status, payment_details)
    values (buyer, lines, ship, order_total, 'Cash on Delivery', 'Unpaid', '{}'::jsonb)
    returning id into new_order;
  return new_order;
end;
$$;
revoke all on function public.place_order(jsonb,jsonb,text,jsonb) from public, anon, authenticated;
grant execute on function public.place_order(jsonb,jsonb,text,jsonb) to authenticated;
