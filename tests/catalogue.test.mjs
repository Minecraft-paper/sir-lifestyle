import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mergeCatalogue,normalizeProduct,sourceCode,safeImage,escapeHtml,imageSrcSet,imageAttrs} from '../dist/catalogue-data.js';
import {imageAssets} from '../dist/image-assets.js';
const listings=JSON.parse(await fs.readFile(new URL('../dist/data/instagram-products.json',import.meta.url),'utf8'));
const existing=[{id:4,title:'Fixture watch',category:'Watches',price:5012,discount_price:12,stock:1000,image:'/assets/sir-mark.webp',description:'',is_best_seller:true}];
test('copies the source listing with its exact price, discount and stock',()=>{
  const result=mergeCatalogue(listings,existing),p=result.find(p=>p.databaseId===4);
  assert.equal(result.length,20);assert.equal(p.name,'Fixture watch');assert.equal(p.price,5000);assert.equal(p.stock,1000);
});
test('every Instagram post has a real local photo, enquiry price and source URL',async()=>{
  assert.equal(listings.length,19);assert.equal(new Set(listings.map(p=>p.id)).size,19);
  for(const p of listings){
    assert.equal(p.price,null);assert.equal(p.stock,null);
    assert.match(p.sourceUrl,/^https:\/\/www.instagram.com\/sirlifestyle.bd\/p\//);
    const image=await fs.readFile(new URL('../dist'+p.image,import.meta.url));
    if(p.image.endsWith('.png')) {
      assert.deepEqual([...image.subarray(0,8)],[137,80,78,71,13,10,26,10]);
      assert.ok(image.readUInt32BE(16)>0 && image.readUInt32BE(20)>0);
    } else {
      assert.deepEqual([...image.subarray(0,3)],[255,216,255]);
    }
  }
});
test('portal edits replace imported rows and deletion does not resurrect them',()=>{
  const p=listings[0],row={id:99,title:'Updated watch',price:6000,discount_price:500,stock:2,category:'Watches',description:'Edited copy\n\nInstagram: '+p.sourceUrl,image:p.image};
  const result=mergeCatalogue(listings,[...existing,row]);assert.equal(result.length,2);assert.equal(result.find(p=>p.id===listings[0].id).price,5500);assert.equal(result.find(p=>p.id===listings[0].id).name,'Updated watch');assert.ok(!result.some(p=>p.id===listings[1].id));
});
test('unpriced imports stay on request until a real price is entered',()=>{const p=normalizeProduct({id:88,title:'Watch',price:0,stock:0,description:'Instagram: '+listings[0].sourceUrl});assert.equal(p.price,null);assert.equal(p.priceOnRequest,true);});
test('all nonpositive selling prices need confirmation regardless of listing source',()=>{
  for(const row of [{price:0,discount_price:0},{price:5000,discount_price:5000}]){
    const p=normalizeProduct({id:89,title:'Watch',stock:1,...row});
    assert.equal(p.price,null);assert.equal(p.priceOnRequest,true);assert.equal(p.discount,0);assert.equal(p.originalPrice,null);
  }
  assert.equal(normalizeProduct({id:90,title:'Watch',price:0.49,stock:1}).price,0.49);
  assert.equal(normalizeProduct({id:91,title:'Watch',price:4750.25,discount_price:0.01,stock:1}).price,4750.24);
});

test('polished originals resolve to deployable WebP photos without changing prices or stock',async()=>{
  const edited=listings.filter(p=>p.category!=='Perfumes'&&!p.image.endsWith('.png'));
  assert.equal(edited.length,16);
  for(const p of edited){
    const resolved=safeImage(p.image);
    assert.match(resolved,/^\/assets\/optimized\/products\/polished\/[A-Za-z0-9_-]+\.webp$/);
    const bytes=await fs.readFile(new URL('../dist'+resolved,import.meta.url));
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.equal(p.price,null);assert.equal(p.stock,null);
  }
});

test('perfumes use compressed copies of the same photo and unknown staff replacements remain authoritative',()=>{
  for(const p of listings.filter(p=>p.category==='Perfumes'))assert.equal(safeImage(p.image),imageAssets[p.image].src);
  for(const src of ['/img/new-shop-photo','/assets/products/replacement.jpg','https://shop.example/new-watch.webp'])assert.equal(safeImage(src),src);
});

test('all bundled photo variants exist as WebP and resolve from original and optimized URLs',async()=>{
  const originals=[];
  for(const folder of ['assets/products','assets/categories']){
    for(const file of await fs.readdir(new URL('../dist/'+folder+'/',import.meta.url),{recursive:true})){
      if(/\.(jpg|jpeg|png|webp)$/i.test(file))originals.push('/'+folder+'/'+file.replaceAll('\\','/'));
    }
  }
  assert.deepEqual(Object.keys(imageAssets).sort(),originals.sort());
  for(const [original,image] of Object.entries(imageAssets)){
    for(const variant of image.srcset.split(', ')){
      const [url,width]=variant.split(' '),bytes=await fs.readFile(new URL('../dist'+url,import.meta.url));
      assert.match(width,/^\d+w$/);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
    }
    assert.equal(safeImage(image.src),image.src);
    assert.equal(imageSrcSet(image.src),image.srcset);
    assert.match(imageAttrs(image.src,'45vw'),/sizes="45vw"/);
    if(!original.startsWith('/assets/products/')||original.includes('/polished/'))assert.equal(safeImage(original),image.src);
  }
  assert.equal(imageSrcSet('/img/new-shop-photo'),'');
  assert.equal(imageAttrs('javascript:alert(1)','45vw'),'');
});
test('deleting the last imported product keeps fallback listings removed',()=>{const result=mergeCatalogue(listings,existing,{managed:true});assert.equal(result.length,1);assert.equal(result[0].databaseId,4);assert.deepEqual(mergeCatalogue(listings,[],{managed:true}),[]);});
test('crafted source references cannot become HTML-bearing product IDs',()=>{for(const payload of ['x" onmouseover="alert(1)','x\'><img src=x onerror=alert(1)>','x y']){const row={id:77,title:'Watch',description:'Instagram: https://www.instagram.com/sirlifestyle.bd/p/'+payload+'/'};assert.equal(sourceCode(row),undefined);assert.equal(normalizeProduct(row).id,'db-77');}});
test('database strings cannot inject HTML or unsafe image URLs',()=>{assert.equal(escapeHtml('<img src=x onerror="alert(1)">'),'&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');assert.equal(safeImage('javascript:alert(1)'),'/assets/sir-mark.webp');assert.equal(safeImage('//evil.test/image'),'/assets/sir-mark.webp');});
