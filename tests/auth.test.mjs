import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadAuthOptions,signInReturnUrl} from '../dist/auth-options.js';

test('sign-in returns to the current site and preserves the page and filters',()=>{
  assert.equal(signInReturnUrl({origin:'https://sir-lifestyle.pages.dev',pathname:'/catalogue/',search:'?category=Watches'}),'https://sir-lifestyle.pages.dev/catalogue/?category=Watches');
  assert.equal(signInReturnUrl({origin:'http://127.0.0.1:4173',pathname:'/merchant-portal/',search:''}),'http://127.0.0.1:4173/merchant-portal/');
  assert.equal(new URL(signInReturnUrl({origin:'https://sir-lifestyle.pages.dev',pathname:'//other.test/path',search:''})).origin,'https://sir-lifestyle.pages.dev');
});
test('only configured sign-in methods are offered and publishable keys are not sent as JWTs',async()=>{
  const options=await loadAuthOptions({supabaseUrl:'https://shop.example.test/',supabaseAnonKey:'sb_publishable_test'},async(url,init)=>{
    assert.equal(url,'https://shop.example.test/auth/v1/settings');
    assert.deepEqual(init.headers,{apikey:'sb_publishable_test'});
    return Response.json({external:{email:true,google:false,phone:false}});
  });
  assert.deepEqual(options,{email:true,google:false,phone:false,emailTeamOnly:false});
});
test('unavailable auth settings do not activate unconfigured providers',async()=>{
  await assert.rejects(loadAuthOptions({supabaseUrl:'https://shop.example.test',supabaseAnonKey:'public'},async()=>new Response('',{status:503})),/temporarily unavailable/);
});
