import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {rateLimit,rejectCrossOrigin} from '../functions/_lib/request-limits.js';
import {apiSecurity} from '../functions/_lib/api-security.js';
import {fetchWithTimeout,readPages} from '../dist/requests.js';
import {validatePublicConfig,checkDeployment} from '../scripts/check-deploy.mjs';
import {healthHandler} from '../functions/_lib/health.js';

async function database(){
  const db=new DatabaseSync(':memory:');
  db.exec(await fs.readFile(new URL('../d1-migrations/0002_request_limits.sql',import.meta.url),'utf8'));
  return {db,binding:{prepare(sql){return {bind(...params){return {first:async()=>db.prepare(sql).get(...params),run:async()=>db.prepare(sql).run(...params)};}};}}};
}
const ask=(ip='192.0.2.1')=>new Request('https://shop.test/api/photos/upload',{method:'POST',headers:{'CF-Connecting-IP':ip}});
test('simultaneous upload attempts share an atomic quota and do not store raw IPs',async()=>{
  const {db,binding}=await database();
  try{
    const replies=await Promise.all(Array.from({length:100},()=>rateLimit(ask(),{CATALOGUE_STATE:binding},{now:600000})));
    assert.equal(replies.filter(r=>r===null).length,60);assert.equal(replies.filter(r=>r?.status===429).length,40);
    assert.equal(db.prepare('SELECT hits FROM request_limits').get().hits,60);
    const row=db.prepare('SELECT key FROM request_limits').get();assert.match(row.key,/^[a-f0-9]{64}$/);assert.ok(!row.key.includes('192.0.2.1'));
    assert.equal(await rateLimit(ask('192.0.2.2'),{CATALOGUE_STATE:binding},{now:600000}),null);
    assert.equal(await rateLimit(ask(),{CATALOGUE_STATE:binding},{now:660000}),null);
  }finally{db.close();}
});
test('quota failure closes mutations, cross-origin writes are rejected, and gateway returns remain possible',async()=>{
  assert.equal((await rateLimit(ask(),{})).status,503);
  assert.equal(rejectCrossOrigin(new Request('https://shop.test/api/catalogue/state',{method:'POST',headers:{Origin:'https://evil.test'}})).status,403);
  assert.equal(rejectCrossOrigin(new Request('https://shop.test/api/pay/callback/bkash/order',{method:'POST',headers:{Origin:'https://gateway.test'}})),null);
});
test('API failures return safe errors, security headers and private-data-free correlation logs',async()=>{
  const logs=[];
  const response=await apiSecurity({request:new Request('https://shop.test/api/health?token=secret'),env:{},next:async()=>{throw new Error('PRIVATE_TOKEN customer@example.test');}},{log:line=>logs.push(line)});
  assert.equal(response.status,503);assert.equal(response.headers.get('X-Frame-Options'),'DENY');
  assert.ok(response.headers.get('X-Request-ID'));assert.equal(logs.length,1);
  assert.ok(!JSON.stringify(logs).includes('secret'));assert.ok(!JSON.stringify(logs).includes('PRIVATE_TOKEN'));assert.ok(!JSON.stringify(logs).includes('customer@'));
  assert.ok(!(await response.text()).includes('PRIVATE_TOKEN'));
  const timed=await apiSecurity({request:new Request('https://shop.test/api/health'),env:{},next:()=>new Promise(()=>{})},{timeoutMs:5,log(){}});
  assert.equal(timed.status,504);
});
test('paged reads include later records and fail rather than silently truncating overlarge collections',async()=>{
  const values=Array.from({length:405},(_,i)=>i),offsets=[];
  const result=await readPages(async(offset,size)=>{offsets.push(offset);return values.slice(offset,offset+size);});
  assert.equal(result.length,405);assert.deepEqual(offsets,[0,200,400]);
  await assert.rejects(readPages(async()=>[1,2],{pageSize:2,maxRows:3}),/too large/);
});
test('HTTP deadlines abort the underlying request and caller cancellation is retained',async()=>{
  const previous=globalThis.fetch;
  const keepAlive=setTimeout(()=>{},100);
  globalThis.fetch=async(_input,{signal})=>new Promise((_,reject)=>{if(signal.aborted)reject(signal.reason);else signal.addEventListener('abort',()=>reject(signal.reason),{once:true});});
  try{
    await assert.rejects(fetchWithTimeout('https://shop.test',{},5),/time(?:d out|out)/i);
    const c=new AbortController();c.abort(new Error('Caller stopped'));
    await assert.rejects(fetchWithTimeout('https://shop.test',{signal:c.signal}),/Caller stopped/);
  }finally{globalThis.fetch=previous;clearTimeout(keepAlive);}
});
test('deployment checks reject privileged public configuration and exposed debug files',async()=>{
  assert.throws(()=>validatePublicConfig({supabaseUrl:'https://db.test',supabaseAnonKey:'sb_secret_not-public'}),/publishable/);
  assert.throws(()=>validatePublicConfig({supabaseUrl:'https://db.test',supabaseAnonKey:'sb_publishable_example',privateKey:'sensitive'}),/Unexpected/);
  const temporary=await fs.mkdtemp(new URL('../.deploy-check-',import.meta.url));
  try{
    await fs.writeFile(temporary+'/.env','EXAMPLE=1');
    await assert.rejects(checkDeployment(temporary),/Private or debug/);
  }finally{
    const workspace=fileURLToPath(new URL('../',import.meta.url));
    assert.ok(path.resolve(temporary).startsWith(path.join(workspace,'.deploy-check-')));
    await fs.rm(temporary,{recursive:true,force:true});
  }
});
test('a response body that stalls after successful headers still reaches its deadline',async()=>{
  const server=createServer((_request,response)=>{response.writeHead(200,{'Content-Type':'application/json'});response.write('{"pending":');});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const response=await fetchWithTimeout('http://127.0.0.1:'+server.address().port,{},500);
    assert.equal(response.status,200);
    await assert.rejects(response.json(),/abort|timeout/i);
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
test('health checks verify both stores and expose neither configuration nor upstream error details',async()=>{
  const previous=globalThis.fetch;
  const handle=healthHandler({supabaseUrl:'https://db.example.test',supabaseAnonKey:'public-key'});
  const context={request:new Request('https://shop.test/api/health'),env:{CATALOGUE_STATE:{prepare(){return {first:async()=>({healthy:1})};}}}};
  try{
    globalThis.fetch=async(_url,init)=>{assert.equal(init.method,'HEAD');return new Response(null,{status:200});};
    assert.deepEqual(await (await handle(context)).json(),{status:'ok'});
    globalThis.fetch=async()=>{throw new Error('PRIVATE upstream configuration');};
    const response=await handle(context);assert.equal(response.status,503);assert.deepEqual(await response.json(),{status:'unavailable'});
  }finally{globalThis.fetch=previous;}
});
