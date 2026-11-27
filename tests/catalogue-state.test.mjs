import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {catalogueStateHandlers} from '../functions/_lib/catalogue-state.js';

const config={supabaseUrl:'https://shop.example.test',supabaseAnonKey:'public-test-key'};
const description='Instagram: https://www.instagram.com/sirlifestyle.bd/p/Example123/';
const reply=data=>Response.json(data);
async function stateDatabase(t){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(await fs.readFile(new URL('../migrations/0001_catalogue_state.sql',import.meta.url),'utf8'));
  t.after(()=>sqlite.close());
  return {prepare:sql=>({first:async()=>sqlite.prepare(sql).get(),run:async()=>sqlite.prepare(sql).run()})};
}
test('an observed import stays authoritative after every imported row is deleted',async t=>{
  const env={CATALOGUE_STATE:await stateDatabase(t)};let rows=[{description}],requests=0;
  const handlers=catalogueStateHandlers(config,async()=>{requests++;return reply(rows);});
  assert.deepEqual(await (await handlers.get({env})).json(),{managed:true});
  rows=[];
  assert.deepEqual(await (await handlers.get({env})).json(),{managed:true});
  assert.equal(requests,1);
});
test('an empty unimported store still allows the initial Instagram collection',async t=>{
  const env={CATALOGUE_STATE:await stateDatabase(t)};
  assert.deepEqual(await (await catalogueStateHandlers(config,async()=>reply([])).get({env})).json(),{managed:false});
});
test('only authenticated staff can mark the catalogue managed',async t=>{
  const env={CATALOGUE_STATE:await stateDatabase(t)};let role='customer';
  const handlers=catalogueStateHandlers(config,async url=>reply(url.includes('/auth/')?{id:'user-1'}:[{role}]));
  const request=headers=>new Request('https://shop.test/api/catalogue/state',{method:'POST',headers});
  assert.equal((await handlers.post({env,request:request({})})).status,401);
  assert.equal((await handlers.post({env,request:request({Authorization:'Bearer test-token'})})).status,403);
  assert.equal((await handlers.post({env,request:request({Authorization:'Bearer test-token',Origin:'https://other.test'})})).status,403);
  role='merchant';
  assert.deepEqual(await (await handlers.post({env,request:request({Authorization:'Bearer test-token'})})).json(),{managed:true});
  const readOnly=catalogueStateHandlers(config,()=>{throw new Error('A saved flag must not depend on product rows');});
  assert.deepEqual(await (await readOnly.get({env})).json(),{managed:true});
});
test('missing storage and upstream failures do not report an unmanaged catalogue',async t=>{
  const handlers=catalogueStateHandlers(config,async()=>new Response('',{status:503}));
  assert.equal((await handlers.get({env:{}})).status,503);
  const env={CATALOGUE_STATE:await stateDatabase(t)};
  assert.equal((await handlers.get({env})).status,503);
});
