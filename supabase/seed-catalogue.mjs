// Produces SQL from the checked-in public catalogue. No customer or account data is copied.
import fs from 'node:fs';
const read=name=>JSON.parse(fs.readFileSync(new URL('../dist/data/'+name,import.meta.url),'utf8'));
const listings=read('instagram-products.json'),snapshot=read('sir-fashion-products.json');
const quote=value=>value==null?'null':"'"+String(value).replaceAll("'","''")+"'";
const categories=[...new Set([...listings,...snapshot].map(p=>p.category).filter(Boolean))];
const statements=['begin;',`insert into public.categories(name) values ${categories.map(name=>'('+quote(name)+')').join(',')} on conflict(name) do nothing;`];
for(const p of snapshot) statements.push(`insert into public.products(id,title,category,price,discount_price,stock,image,description,is_best_seller,created_at) values (${p.id},${quote(p.title)},${quote(p.category)},${p.price},${p.discount_price},${p.stock},${quote(p.image.startsWith('/img/')?'/assets/products/sir-fashion-4.jpg':p.image)},${quote(p.description)},${!!p.is_best_seller},${quote(p.created_at)}) on conflict(id) do nothing;`);
statements.push("select setval(pg_get_serial_sequence('public.products','id'),coalesce((select max(id) from public.products),1));");
for(const p of listings){
  const description=p.description+'\n\n'+p.features.join('\n')+'\n\nInstagram: '+p.sourceUrl;
  statements.push(`insert into public.products(title,category,price,discount_price,stock,image,description,is_best_seller) select ${quote(p.name)},${quote(p.category)},0,0,0,${quote(p.image)},${quote(description)},false where not exists (select 1 from public.products where position(${quote('Instagram: '+p.sourceUrl)} in description)>0);`);
}
statements.push('commit;');
process.stdout.write(statements.join('\n'));
