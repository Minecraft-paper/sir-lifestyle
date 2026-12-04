-- Default category artwork; preserve any cover already chosen by shop staff.
update public.categories as c set cover_image = v.cover
from (values
  ('Watches', '/assets/categories/watches-v1.jpg'),
  ('Footwear', '/assets/categories/footwear-v1.jpg'),
  ('Perfumes', '/assets/categories/perfumes-v1.jpg'),
  ('Audio & Accessories', '/assets/categories/audio-accessories-v1.jpg'),
  ('Jewellery', '/assets/categories/jewellery-v1.jpg'),
  ('Laptops', '/assets/categories/laptops-v1.jpg'),
  ('Bags', '/assets/categories/bags-v1.jpg'),
  ('Phones', '/assets/categories/phones-v1.jpg'),
  ('Earbuds', '/assets/categories/earbuds-v1.jpg')
) as v(name,cover)
where c.name=v.name and c.cover_image is null;
