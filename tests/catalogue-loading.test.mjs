import {test} from 'node:test';
import assert from 'node:assert/strict';

let moduleId=0;
async function loader(t,{managed=true,rows=[],failed=false,stateFailed=false}={}){
  const previous=globalThis.fetch,requests=[];
  const config={supabaseUrl:'https://inventory.example.test',supabaseAnonKey:'public-test-key'};
  const state={rows,failed};
  globalThis.fetch=async url=>{
    requests.push(url);
    if(url==='/public-config.json')return Response.json(config);
    if(url==='/api/catalogue/state')return stateFailed?new Response('',{status:503}):Response.json({managed});
    if(url.startsWith(config.supabaseUrl))return state.failed?new Response('',{status:503}):Response.json(state.rows);
    if(url==='/data/instagram-products.json')return Response.json([{id:'ig-initial',name:'Initial watch',category:'Watches',features:['Original detail']},{id:'ig-deleted',name:'Deleted watch',category:'Other'}]);
    throw Error('Unexpected saved catalogue request: '+url);
  };
  t.after(()=>{globalThis.fetch=previous;});
  const {loadCatalogue}=await import('../dist/catalogue-data.js?loading-test='+ ++moduleId);
  return {loadCatalogue,requests,state};
}

test('managed inventory contains only live rows and their categories',async t=>{
  const {loadCatalogue,requests}=await loader(t,{rows:[{id:1,title:'Current watch',category:'Watches'}]});
  const products=await loadCatalogue();
  assert.deepEqual(products.map(p=>p.name),['Current watch']);
  assert.deepEqual(products.map(p=>p.category),['Watches']);
  assert.equal(requests.some(url=>url.includes('/data/')),false);
});

test('a later navigation rereads inventory after its last product is deleted',async t=>{
  const {loadCatalogue,state}=await loader(t,{rows:[{id:1,title:'Current watch',category:'Watches'}]});
  assert.equal((await loadCatalogue()).length,1);
  state.rows=[];
  assert.deepEqual(await loadCatalogue(),[]);
});

test('an inventory outage rejects instead of reviving saved or deleted products, then permits retry',async t=>{
  const {loadCatalogue,state,requests}=await loader(t,{failed:true});
  await assert.rejects(loadCatalogue(),/inventory unavailable/);
  assert.equal(requests.some(url=>url.includes('/data/')),false);
  state.failed=false;
  assert.deepEqual(await loadCatalogue(),[]);
});

test('unknown catalogue state stays authoritative to live inventory',async t=>{
  const {loadCatalogue,requests}=await loader(t,{stateFailed:true});
  assert.deepEqual(await loadCatalogue(),[]);
  assert.equal(requests.some(url=>url.includes('/data/')),false);
});

test('the initial collection is available only before an explicit import',async t=>{
  const {loadCatalogue}=await loader(t,{managed:false});
  assert.deepEqual((await loadCatalogue()).map(p=>p.id),['ig-initial','ig-deleted']);
});

test('imported product details are enriched without restoring deleted listings',async t=>{
  const {loadCatalogue}=await loader(t,{rows:[{id:1,title:'Edited watch',category:'Watches',description:'Instagram: https://www.instagram.com/sirlifestyle.bd/p/initial/'}]});
  const products=await loadCatalogue();
  assert.deepEqual(products.map(p=>p.id),['ig-initial']);
  assert.equal(products[0].name,'Edited watch');
  assert.deepEqual(products[0].features,['Original detail']);
});
