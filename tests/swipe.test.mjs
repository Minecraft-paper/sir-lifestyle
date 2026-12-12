import assert from 'node:assert/strict';
import {test} from 'node:test';
import {swipeDirection} from '../dist/swipe.js';
test('swipes require deliberate horizontal movement and preserve vertical scrolling',()=>{
 assert.equal(swipeDirection(-70,8),1);assert.equal(swipeDirection(70,8),-1);
 assert.equal(swipeDirection(30,0),0);assert.equal(swipeDirection(60,80),0);
 assert.equal(swipeDirection(48,0),-1);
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
