import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

test('all relative Pages Function imports resolve before deployment',async()=>{
  const root=fileURLToPath(new URL('../functions/',import.meta.url));
  async function inspect(directory){
    for(const entry of await fs.readdir(directory,{withFileTypes:true})){
      const file=path.join(directory,entry.name);
      if(entry.isDirectory()){await inspect(file);continue;}
      if(!file.endsWith('.js'))continue;
      const code=await fs.readFile(file,'utf8');
      for(const [,relative] of code.matchAll(/from\s+['"]([^'"]+)['"]/g)){
        if(!relative.startsWith('.'))continue;
        assert.ok((await fs.stat(path.resolve(path.dirname(file),relative))).isFile(),`${file}: ${relative}`);
      }
    }
  }
  await inspect(root);
});

test('developers count as staff and have owner-level server access; customers have neither', async () => {
  const {isStaff,isOwnerLevel} = await import('../functions/_lib/auth.js');
  for (const role of ['developer','owner','merchant']) assert.equal(isStaff(role), true, role);
  assert.equal(isStaff('customer'), false);
  assert.equal(isStaff(null), false);
  assert.deepEqual(['developer','owner','merchant','customer'].map(isOwnerLevel), [true,true,false,false]);
});

test('every page is sent with headers that stop framing, type guessing and full-address referrers', async () => {
  const rules = await fs.readFile(new URL('../dist/_headers', import.meta.url), 'utf8');
  const all = rules.slice(rules.indexOf('\n/*\n'));
  for (const line of ['X-Frame-Options: DENY', "frame-ancestors 'none'", 'X-Content-Type-Options: nosniff', 'Referrer-Policy: strict-origin-when-cross-origin']) assert.ok(all.includes(line), line);
});

test('photo copying only reads the shop photo folder and never follows redirects', async () => {
  const {onRequestPost} = await import('../functions/api/photos/import.js');
  const env = {SUPABASE_URL:'https://db.example.test', SUPABASE_SERVICE_ROLE_KEY:'service'};
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({url:String(url), init});
    if (String(url).endsWith('/auth/v1/user')) return Response.json({id:'u1'});
    if (String(url).includes('/rest/v1/profiles')) return Response.json([{role:'merchant'}]);
    return new Response('', {status:404});
  };
  try {
    const ask = url => onRequestPost({env, request:new Request('https://shop.test/api/photos/import', {method:'POST', headers:{Authorization:'Bearer t'}, body:JSON.stringify({url})})});
    assert.equal((await ask('https://db.example.test/rest/v1/integration_tokens')).status, 400);
    assert.equal((await ask('https://db.example.test/storage/v1/object/public/other-bucket/a.jpg')).status, 400);
    assert.equal((await ask('https://evil.example/storage/v1/object/public/product-images/a.jpg')).status, 400);
    assert.equal((await ask('https://db.example.test/storage/v1/object/public/product-images/a.jpg')).status, 502);
    const photoFetch = calls.find(c => c.url.includes('/product-images/'));
    assert.equal(photoFetch.init.redirect, 'error');
  } finally { globalThis.fetch = realFetch; }
});

test('the payment callback ignores orders that never started an online payment', async () => {
  const {onRequest} = await import('../functions/api/pay/callback/[provider]/[order].js');
  const {providers} = await import('../functions/_lib/providers.js');
  const realFetch = globalThis.fetch, realConfigured = providers.bkash.isConfigured;
  const writes = [];
  globalThis.fetch = async (url, init = {}) => {
    if (init.method === 'PATCH' || init.method === 'POST') writes.push(String(url));
    return Response.json([{id:'SIR-1', payment_method:'Cash on Delivery', payment_status:'Unpaid', payment_details:{}}]);
  };
  try {
    Object.defineProperty(providers, 'bkash', {value:{...providers.bkash, isConfigured:() => true}, configurable:true, writable:true});
    const res = await onRequest({env:{SUPABASE_URL:'https://db.example.test', SUPABASE_SERVICE_ROLE_KEY:'service'}, params:{provider:'bkash', order:'SIR-1'}, request:new Request('https://shop.test/api/pay/callback/bkash/SIR-1'), waitUntil(){}});
    assert.equal(res.status, 302);
    assert.match(res.headers.get('Location'), /pay=failed/);
    assert.deepEqual(writes, []);
  } finally {
    globalThis.fetch = realFetch;
    Object.defineProperty(providers, 'bkash', {value:{...providers.bkash, isConfigured:realConfigured}, configurable:true, writable:true});
  }
});
