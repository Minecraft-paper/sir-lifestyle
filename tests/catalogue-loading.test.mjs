import {test} from 'node:test';
import assert from 'node:assert/strict';
import {safeImage} from '../dist/catalogue-data.js';

let moduleId=0;
async function loader(t,{managed=true,rows=[],failed=false,stateFailed=false,categories=[],categoryFailed=false}={}){
  const previous=globalThis.fetch,requests=[];
  const config={supabaseUrl:'https://inventory.example.test',supabaseAnonKey:'public-test-key'};
  const state={rows,failed,categories,categoryFailed};
  globalThis.fetch=async url=>{
    requests.push(url);
    if(url==='/public-config.json')return Response.json(config);
    if(url==='/api/catalogue/state')return stateFailed?new Response('',{status:503}):Response.json({managed});
    if(url.startsWith(config.supabaseUrl+'/rest/v1/categories?'))return state.categoryFailed?new Response('',{status:503}):Response.json(state.categories);
    if(url.startsWith(config.supabaseUrl))return state.failed?new Response('',{status:503}):Response.json(state.rows);
    if(url==='/data/instagram-products.json')return Response.json([{id:'ig-initial',name:'Initial watch',category:'Watches',features:['Original detail']},{id:'ig-deleted',name:'Deleted watch',category:'Other'}]);
    throw Error('Unexpected saved catalogue request: '+url);
  };
  t.after(()=>{globalThis.fetch=previous;});
  const {loadCatalogue,loadCategoryNames,loadCategoryDetails,inventoryCategories,homepageCategoryNames}=await import('../dist/catalogue-data.js?loading-test='+ ++moduleId);
  return {loadCatalogue,loadCategoryNames,loadCategoryDetails,inventoryCategories,homepageCategoryNames,requests,state};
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

test('saved categories remain available with no products and deduplicate product category names',async t=>{
  const {loadCatalogue,loadCategoryNames,inventoryCategories}=await loader(t,{rows:[{id:1,title:'Current watch',category:'Watches'}],categories:[{name:'Bags'},{name:'watches'},{name:'Phones'}]});
  const [products,names]=await Promise.all([loadCatalogue(),loadCategoryNames()]);
  assert.deepEqual(inventoryCategories(products,names),['Watches','Bags','Phones']);
  assert.equal(products.length,1);
  assert.equal(products.filter(p=>p.category==='Bags').length,0);
});

test('category changes are reread and failed category requests never revive old names',async t=>{
  const {loadCategoryNames,state}=await loader(t,{categories:[{name:'Bags'}]});
  assert.deepEqual(await loadCategoryNames(),['Bags']);
  state.categories=[];
  assert.deepEqual(await loadCategoryNames(),[]);
  state.categoryFailed=true;
  await assert.rejects(loadCategoryNames(),/categories unavailable/);
  state.categoryFailed=false;
  state.categories=[{name:'Earbuds'}];
  assert.deepEqual(await loadCategoryNames(),['Earbuds']);
});

test('category covers are read afresh while unsafe image schemes fall back',async t=>{
  const {loadCategoryDetails,state}=await loader(t,{categories:[{name:'Watches',cover_image:'/assets/categories/watches-v1.jpg'},{name:'Bags',cover_image:'javascript:alert(1)'}]});
  assert.deepEqual(await loadCategoryDetails(),[{name:'Watches',coverImage:safeImage('/assets/categories/watches-v1.jpg'),homePosition:null},{name:'Bags',coverImage:null,homePosition:null}]);
  state.categories=[{name:'Watches',cover_image:'https://images.example.test/new-cover.jpg'}];
  assert.deepEqual(await loadCategoryDetails(),[{name:'Watches',coverImage:'https://images.example.test/new-cover.jpg',homePosition:null}]);
  state.categories=[];
  assert.deepEqual(await loadCategoryDetails(),[]);
});

test('homepage follows saved slot order and keeps empty categories available to reveal',async t=>{
  const {homepageCategoryNames,loadCategoryDetails,state}=await loader(t,{categories:[{name:'Watches',home_position:4},{name:'Bags',home_position:1},{name:'Phones',home_position:2},{name:'Footwear',home_position:3},{name:'Earbuds',home_position:8}]});
  assert.deepEqual(homepageCategoryNames([{category:'Watches'}],await loadCategoryDetails()),['Bags','Phones','Footwear','Watches','Earbuds']);
  state.categories=[{name:'Watches',home_position:1},{name:'Bags',home_position:2}];
  assert.deepEqual(homepageCategoryNames([],await loadCategoryDetails()),['Watches','Bags']);
  assert.deepEqual(homepageCategoryNames([],[]),[]);
});
