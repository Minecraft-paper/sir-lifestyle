import {test} from 'node:test';
import assert from 'node:assert/strict';
import {productPhotos,photoDraft,uploadPhotoDraft,MAX_PRODUCT_PHOTOS,discardRejectedUploads} from '../dist/product-photos.js';
import {normalizeProduct} from '../dist/catalogue-data.js';
test('legacy covers and selected gallery cover remain authoritative without duplicates',()=>{
 const raw={id:1,title:'Product',image:'/cover.webp',images:['/one.webp','/cover.webp','/two.webp']};
 assert.deepEqual(productPhotos(raw),['/cover.webp','/one.webp','/two.webp']);assert.deepEqual(normalizeProduct(raw).images,productPhotos(raw));assert.equal(photoDraft(raw).cover,'/cover.webp');assert.equal(MAX_PRODUCT_PHOTOS,12);
});
test('saving a different cover keeps all existing and uploaded photos',async()=>{
 const draft={items:[{key:'old',url:'/old.webp'},{key:'new',file:{name:'angle.png'}}],cover:'new'};
 const result=await uploadPhotoDraft(draft,async()=>'/new.webp',async()=>{throw Error('Must not remove');});assert.deepEqual(result,{image:'/new.webp',images:['/old.webp','/new.webp'],uploaded:['/new.webp']});
});
test('a later upload failure cleans only newly created photos and preserves the old gallery',async()=>{
 const removed=[];let uploads=0;const draft={items:[{key:'old',url:'/old.webp'},{key:'a',file:{}},{key:'b',file:{}}],cover:'old'};
 await assert.rejects(uploadPhotoDraft(draft,async()=>{if(++uploads===2)throw Error('Upload unavailable');return '/fresh.webp';},async url=>removed.push(url)),/Upload unavailable/);assert.deepEqual(removed,['/fresh.webp']);assert.equal(draft.items[0].url,'/old.webp');
});
test('missing cover and excess gallery sizes fail before uploading',async()=>{
 let calls=0;const upload=async()=>{calls++;return '/photo.webp';};for(const draft of [{items:[],cover:''},{items:Array.from({length:13},(_,i)=>({key:String(i),file:{}})),cover:'0'},{items:[{key:'one',url:'/one.webp'}],cover:'missing'}])await assert.rejects(uploadPhotoDraft(draft,upload,async()=>{}));assert.equal(calls,0);
});

test('ambiguous save failures retain uploaded photos, explicit database rejections can discard them',async()=>{const removed=[];await discardRejectedUploads({message:'Network lost'},['/new.webp'],async url=>removed.push(url));assert.deepEqual(removed,[]);await discardRejectedUploads({code:'23514'},['/new.webp'],async url=>removed.push(url));assert.deepEqual(removed,['/new.webp']);});
