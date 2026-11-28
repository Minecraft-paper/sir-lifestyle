-- Product photos stay public by their address (/storage/v1/object/public/product-images/...), which
-- does not go through these rules. Only listing or searching the folder needs a rule, and only shop
-- staff need that, so visitors can no longer list every file in the bucket.
drop policy if exists product_photos_public_read on storage.objects;
create policy product_photos_staff_read on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select private.current_shop_role()) in ('developer','owner','merchant'));
