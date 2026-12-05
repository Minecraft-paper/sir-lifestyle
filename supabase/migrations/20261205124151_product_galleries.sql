-- Keep the current image as the cover so older storefronts remain compatible.
alter table public.products add column images text[] not null default '{}';
alter table public.products add constraint products_images_shape check (
  coalesce(array_ndims(images),1)=1 and cardinality(images)<=12
  and array_position(images,null) is null and length(array_to_string(images,''))<=24576
);
alter table public.products add constraint products_cover_in_gallery check (
  cardinality(images)=0 or (image is not null and image=any(images))
);
comment on column public.products.images is 'Product gallery, up to 12 public photo URLs. image remains the selected cover.';
