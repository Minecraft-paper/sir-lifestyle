-- Staff read the shop's recent orders; customer history already has a user/created index.
create index if not exists orders_recent_idx on public.orders(created_at desc,id desc);
