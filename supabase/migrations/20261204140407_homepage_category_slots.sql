-- Four unique homepage slots; all other categories remain in the shop.
alter table public.categories add column home_position smallint
  check (home_position between 1 and 4),
  add constraint categories_home_position_key unique (home_position);

update public.categories c set home_position=v.position
from (values ('Watches',1),('Footwear',2),('Perfumes',3),('Audio & Accessories',4)) v(name,position)
where c.name=v.name;

create function public.set_home_categories(p_names text[]) returns void
language plpgsql security invoker set search_path='' as $$
declare expected integer;
begin
  if coalesce(private.current_shop_role(),'') not in ('developer','owner','merchant') then
    raise exception 'Staff access required' using errcode='42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(741044032);
  select least(4,count(*)::integer) into expected from public.categories;
  if coalesce(cardinality(p_names),0)<>expected
    or (select count(distinct name) from unnest(p_names) name)<>expected
    or (select count(*) from public.categories where name=any(p_names))<>expected then
    raise exception 'Choose four different existing categories (or all categories if fewer than four exist).'
      using errcode='22023';
  end if;
  update public.categories set home_position=null where home_position is not null;
  update public.categories c set home_position=v.position
    from unnest(p_names) with ordinality v(name,position) where c.name=v.name;
end;
$$;
revoke all on function public.set_home_categories(text[]) from public,anon,authenticated;
grant execute on function public.set_home_categories(text[]) to authenticated;
