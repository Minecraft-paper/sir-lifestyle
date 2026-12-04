-- Run as the database owner on a database containing a staff profile.
-- All selection changes are rolled back. No personal data is returned.
begin;
do $$ begin
  perform set_config('request.jwt.claims',json_build_object(
    'sub',(select id from public.profiles where role in ('owner','merchant','developer') limit 1),
    'role','authenticated')::text,true);
end $$;
set local role authenticated;
do $$ begin
  perform public.set_home_categories(array['Phones','Bags','Watches','Footwear']);
  if (select array_agg(name order by home_position) from public.categories where home_position is not null)
    is distinct from array['Phones','Bags','Watches','Footwear'] then raise exception 'Order readback failed'; end if;
  begin
    perform public.set_home_categories(array['Watches','Watches','Phones','Bags']);
    raise exception 'Duplicate accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.set_home_categories(array['Watches','Unknown category','Phones','Bags']);
    raise exception 'Unknown category accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.set_home_categories(array['Watches','Footwear','Perfumes','Phones','Bags']);
    raise exception 'Five categories accepted';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ begin
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000000","role":"authenticated"}',true);
end $$;
set local role authenticated;
do $$ begin
  begin
    perform public.set_home_categories(array['Phones','Bags','Watches','Footwear']);
    raise exception 'Nonstaff accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'Homepage category assertions passed; changes rolled back' as result;
