-- Public cover URLs; category writes retain the existing staff-only RLS policy.
alter table public.categories add column cover_image text;
alter table public.categories add constraint categories_cover_image_url_check check (
  cover_image is null or (
    length(cover_image) between 1 and 2048
    and (cover_image ~ '^/[^/]' or cover_image ~ '^https://')
  )
);
comment on column public.categories.cover_image is 'Optional public category cover URL managed by shop staff.';
