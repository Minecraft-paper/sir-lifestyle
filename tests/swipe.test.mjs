import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cartSwipeOffset,cartSwipeOpen} from '../dist/swipe.js';

test('cart follows the finger directly, with gentle resistance at either edge',()=>{
 assert.equal(cartSwipeOffset(-35),-35);assert.equal(cartSwipeOffset(-80),-80);
 assert.equal(cartSwipeOffset(0),0);assert.equal(cartSwipeOffset(-92),-92);
 assert(cartSwipeOffset(100)>0&&cartSwipeOffset(100)<20);
 assert(cartSwipeOffset(-200)<-92&&cartSwipeOffset(-200)>-114);
});
test('cart release opens past halfway or on a flick and closes on reversal',()=>{
 assert.equal(cartSwipeOpen(-30),false);assert.equal(cartSwipeOpen(-60),true);
 assert.equal(cartSwipeOpen(-20,-.6),true);assert.equal(cartSwipeOpen(-72,.6),false);
 assert.equal(cartSwipeOpen(10,.5),false);
});

test('photo release follows distance or a deliberate flick, and a reversal can return home',async()=>{
 const {photoSwipeDirection}=await import('../dist/swipe.js');
 assert.equal(photoSwipeDirection(-110,390),1);
 assert.equal(photoSwipeDirection(110,390),-1);
 assert.equal(photoSwipeDirection(-30,390),0);
 assert.equal(photoSwipeDirection(-30,390,-.7),1);
 assert.equal(photoSwipeDirection(10,390,2),0);
 assert.equal(photoSwipeDirection(-100,390,.8),0);
});
