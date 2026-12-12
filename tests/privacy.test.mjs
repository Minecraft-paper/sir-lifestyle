import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=path=>fs.readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');
test('privacy policy is static, indexable and linked from every public page',()=>{
 const html=read('privacy-policy/index.html');assert.match(html,/<h1>Privacy Policy<\/h1>/);assert.match(html,/rel="canonical" href="https:\/\/sir-lifestyle.pages.dev\/privacy-policy\/"/);assert(!html.includes('noindex'));assert.match(read('sitemap.xml'),/https:\/\/sir-lifestyle.pages.dev\/privacy-policy\//);
 const schema=JSON.parse(html.match(/id="site-schema">(.*?)<\/script>/s)[1]);assert.equal(schema.itemListElement.at(-1).name,'Privacy policy');
 for(const file of ['index.html','catalogue/index.html','catalogue/watches/index.html','catalogue/technology/index.html','checkout/index.html','orders/index.html','product/index.html','privacy-policy/index.html'])assert.equal([...read(file).matchAll(/href="\/privacy-policy\/"/g)].length,1,file);
 for(const id of ['about','information','purposes','sharing','storage','keeping-data','choices','contact'])assert(html.includes('id="'+id+'"'));
 assert.match(html,/https:\/\/www.instagram.com\/sirlifestyle.bd\//);
});
