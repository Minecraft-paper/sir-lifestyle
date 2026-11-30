import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {readLimitedBody,readJson} from '../functions/_lib/body.js';
import {makeState,checkState,browserNonce,oauthCookie,deleteFile,resetCache,MAX_BYTES} from '../functions/_lib/google.js';
import {onRequestGet as image} from '../functions/img/[id].js';
import {onRequest as middleware} from '../functions/_lib/security.js';
import {securityHeaders} from '../dist/security-headers.js';

const env={SUPABASE_URL:'https://db.example.test',SUPABASE_SERVICE_ROLE_KEY:'test-service',GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-secret'};
const folder='shop-folder-123';
const photo='shop-photo-123';
const png=new Uint8Array(24);png.set([137,80,78,71,13,10,26,10]);png.set([73,72,68,82],12);

async function mockFetch(fn,run){
  const original=globalThis.fetch;globalThis.fetch=fn;resetCache();
  try{return await run();}finally{globalThis.fetch=original;resetCache();}
}

function driveMock({metadata={},bytes=png,type='image/png',failMetadata=false}={}){
  const calls=[];
  return {calls,fetch:async(address,init={})=>{
    const url=new URL(address);calls.push({url,init});
    if(url.pathname.endsWith('/auth/v1/user'))return Response.json({id:'staff'});
    if(url.pathname.endsWith('/profiles'))return Response.json([{role:'merchant'}]);
    if(url.pathname.endsWith('/integration_tokens'))return Response.json([{value:{folder_id:folder,refresh_token:'test-refresh'}}]);
    if(url.hostname==='oauth2.googleapis.com')return Response.json({access_token:'test-access',expires_in:3600});
    if(url.pathname.endsWith('/files/'+photo)){
      if(init.method==='DELETE')return new Response(null,{status:204});
      if(url.searchParams.get('alt')==='media')return new Response(bytes,{headers:{'Content-Type':type}});
      if(failMetadata)return new Response(null,{status:403});
      return Response.json({id:photo,mimeType:'image/png',parents:[folder],size:bytes.length,trashed:false,...metadata});
    }
    throw new Error('Unexpected test URL: '+url.pathname);
  }};
}

test('declared and chunked oversized bodies are cancelled before buffering beyond the limit',async()=>{
  let cancelled=0;
  const source=(headers,chunks)=>({headers:new Headers(headers),body:new ReadableStream({start(c){for(const chunk of chunks)c.enqueue(chunk);},cancel(){cancelled++;}})});
  await assert.rejects(readLimitedBody(source({'Content-Length':'100'},[]),8),{status:413});
  await assert.rejects(readLimitedBody(source({},[new Uint8Array(5),new Uint8Array(5)]),8),{status:413});
  assert.equal(cancelled,2);
  assert.deepEqual(await readLimitedBody(new Response(new Uint8Array([1,2,3])),3),new Uint8Array([1,2,3]));
  await assert.rejects(readJson(new Request('https://shop.test',{method:'POST',body:'nullbroken'})),{status:400});
});

test('a stalled body times out even if its cancellation promise never settles',async()=>{
  let cancelled=false;
  const body=new ReadableStream({cancel(){cancelled=true;return new Promise(()=>{});}});
  await assert.rejects(readLimitedBody({headers:new Headers(),body},8,{timeoutMs:10}),{status:408});
  assert.equal(cancelled,true);
});

test('Drive deletion refuses folders, files outside the shop, trashed files, SVG and unknown metadata',async()=>{
  for(const options of [
    {metadata:{parents:['another-folder']}},{metadata:{mimeType:'application/vnd.google-apps.folder'}},
    {metadata:{trashed:true}},{metadata:{mimeType:'image/svg+xml'}},{metadata:{size:MAX_BYTES+1}},{failMetadata:true},
  ]){
    const mock=driveMock(options);
    await mockFetch(mock.fetch,async()=>{
      assert.equal(await deleteFile(env,folder),false);
      assert.equal(await deleteFile(env,photo),false);
      assert.equal(mock.calls.some(c=>c.init.method==='DELETE'),false);
      assert.equal(mock.calls.some(c=>c.url.searchParams.get('alt')==='media'),false);
    });
  }
  const mock=driveMock();
  await mockFetch(mock.fetch,async()=>assert.equal(await deleteFile(env,photo),true));
  assert.equal(mock.calls.filter(c=>c.init.method==='DELETE').length,1);
});

test('photo routes reject SVG, mismatched signatures and files outside the shop',async()=>{
  for(const options of [
    {metadata:{mimeType:'image/svg+xml'},type:'image/svg+xml',bytes:'<svg onload="alert(1)"/>'},
    {bytes:'<svg onload="alert(1)"/>'},
    {metadata:{parents:['another-folder']}},
    {type:'image/svg+xml'},
  ]){
    const mock=driveMock(options);
    await mockFetch(mock.fetch,async()=>{
      const response=await image({request:new Request('https://shop.test/img/'+photo),params:{id:photo},env});
      assert.equal(response.status,404);
      assert.equal(response.headers.get('Cache-Control'),'no-store');
    });
  }
});

test('valid raster product-photo previews work and use a fresh cache namespace',async()=>{
  const mock=driveMock(),original=globalThis.caches,puts=[],waits=[];
  globalThis.caches={default:{match:async key=>{assert.equal(new URL(key.url).searchParams.get('photo-security'),'2');return null;},put:async(...args)=>puts.push(args)}};
  try{
    await mockFetch(mock.fetch,async()=>{
      const response=await image({request:new Request('https://shop.test/img/'+photo),params:{id:photo},env,waitUntil:promise=>waits.push(promise)});
      assert.equal(response.status,200);
      assert.equal(response.headers.get('Content-Type'),'image/png');
      assert.equal(response.headers.get('X-Content-Type-Options'),'nosniff');
      assert.match(response.headers.get('Content-Security-Policy'),/sandbox/);
      assert.deepEqual(new Uint8Array(await response.arrayBuffer()),png);
      await Promise.all(waits);assert.equal(puts.length,1);
      assert.equal(mock.calls.some(c=>c.url.pathname.endsWith('/products')),false);
    });
  }finally{if(original===undefined)delete globalThis.caches;else globalThis.caches=original;}
});

test('an image cache hit is refused when current Drive metadata no longer belongs to the shop',async()=>{
  const mock=driveMock({metadata:{parents:['elsewhere']}}),original=globalThis.caches;
  globalThis.caches={default:{match:async()=>{throw new Error('Cache must not be checked before authorization.');}}};
  try{await mockFetch(mock.fetch,async()=>assert.equal((await image({request:new Request('https://shop.test/img/'+photo),params:{id:photo},env})).status,404));}
  finally{if(original===undefined)delete globalThis.caches;else globalThis.caches=original;}
});

test('Drive OAuth binds separate nonces to the browser and consumes matching state only once',async()=>{
  const rows=new Map(),deletes=[];
  rows.set('google_drive',{refresh_token:'keep-connection'});
  await mockFetch(async(address,init={})=>{
    const url=new URL(address),q=url.searchParams;
    if(init.method==='POST'){
      const row=JSON.parse(init.body);rows.set(row.name,row.value);return new Response(null,{status:201});
    }
    assert.equal(init.method,'DELETE');deletes.push(q);
    if(q.get('name')==='like.oauth:drive:*'){
      assert.equal(q.get('value->>kind'),'eq.drive_oauth');
      const cutoff=q.get('value->>expires_at').slice(3);
      for(const [key,value] of rows)if(key.startsWith('oauth:drive:')&&value.kind==='drive_oauth'&&value.expires_at<cutoff)rows.delete(key);
      return new Response(null,{status:204});
    }
    const key=q.get('name').slice(3),value=rows.get(key);
    const matches=value&&'eq.'+value.browser_hash===q.get('value->>browser_hash')&&value.expires_at>q.get('value->>expires_at').slice(3);
    assert.equal(init.headers.Prefer,'return=representation');
    if(matches)rows.delete(key);
    return Response.json(matches?[{value}]:[]);
  },async()=>{
    const {state,browser}=await makeState(env,'owner-id');
    assert.notEqual(state,browser);
    const stored=[...rows.entries()].find(([key])=>key.startsWith('oauth:drive:'));
    assert.equal(stored[0].includes(state),false);
    assert.equal(stored[1].browser_hash.includes(browser),false);
    const cookie=oauthCookie(browser,600);
    for(const flag of ['__Host-','HttpOnly','Secure','SameSite=Lax','Path=/','Max-Age=600'])assert.ok(cookie.includes(flag));
    assert.equal(browserNonce(new Request('https://shop.test',{headers:{Cookie:cookie}})),browser);
    assert.equal(await checkState(env,state,'a'.repeat(43)),null);
    assert.equal(await checkState(env,state,''),null);
    const outcomes=await Promise.all([checkState(env,state,browser),checkState(env,state,browser)]);
    assert.deepEqual(outcomes.sort(),['owner-id',null].sort());
    const expired=await makeState(env,'owner-id');
    for(const [key,value] of rows)if(key.startsWith('oauth:drive:'))value.expires_at=new Date(Date.now()-1000).toISOString();
    assert.equal(await checkState(env,expired.state,expired.browser),null);
    await makeState(env,'owner-id');
    assert.equal(rows.get('google_drive').refresh_token,'keep-connection');
    assert.ok(deletes.length>=5);
  });
});

test('photo endpoints enforce body limits after staff authentication',async()=>{
  const {onRequestPost:upload}=await import('../functions/api/photos/upload.js');
  const {onRequestPost:copy}=await import('../functions/api/photos/import.js');
  const mock=driveMock();
  await mockFetch(mock.fetch,async()=>{
    assert.equal((await upload({env,request:new Request('https://shop.test/api/photos/upload',{method:'POST',headers:{Authorization:'Bearer test','Content-Length':String(MAX_BYTES+1)},body:'x'})})).status,413);
    assert.equal((await copy({env,request:new Request('https://shop.test/api/photos/import',{method:'POST',headers:{Authorization:'Bearer test'},body:'x'.repeat(16385)})})).status,413);
    assert.equal(mock.calls.some(c=>c.url.hostname==='www.googleapis.com'),false);
  });
});

test('static and Function headers prohibit inline scripts and preserve the image sandbox',async()=>{
  const config=JSON.parse(await fs.readFile(new URL('../dist/public-config.json',import.meta.url),'utf8'));
  const expected=securityHeaders(config.supabaseUrl);
  const rules=await fs.readFile(new URL('../dist/_headers',import.meta.url),'utf8');
  for(const [key,value] of Object.entries(expected))assert.ok(rules.includes(`${key}: ${value}`),key);
  const response=await middleware({next:async()=>new Response('safe',{headers:{'Content-Security-Policy':"sandbox; default-src 'none'",'Set-Cookie':'test=value; HttpOnly; Secure'}})});
  const csp=response.headers.get('Content-Security-Policy');
  assert.ok(csp.endsWith(expected['Content-Security-Policy']));
  for(const directive of ["default-src 'self'","script-src 'self'","script-src-attr 'none'","connect-src 'self'",'sandbox'])assert.ok(csp.includes(directive));
  assert.equal(response.headers.get('Set-Cookie'),'test=value; HttpOnly; Secure');
  assert.equal(response.headers.get('X-Frame-Options'),'DENY');
  assert.equal(await response.text(),'safe');
});

test('Nagad remains unavailable even with every legacy environment setting supplied',async()=>{
  const nagad=await import('../functions/_lib/nagad.js');
  assert.equal(nagad.isConfigured({NAGAD_BASE_URL:'https://gateway.test',NAGAD_MERCHANT_ID:'test',NAGAD_MERCHANT_NUMBER:'test',NAGAD_MERCHANT_PRIVATE_KEY:'test',NAGAD_PG_PUBLIC_KEY:'test'}),false);
  await assert.rejects(nagad.createPayment(),/not available/);
  assert.deepEqual(await nagad.verifyPayment(),{ok:false,reason:'gateway_not_verified'});
});
