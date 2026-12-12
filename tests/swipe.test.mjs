import assert from 'node:assert/strict';
import {test} from 'node:test';
import {swipeDirection} from '../dist/swipe.js';
test('swipes require deliberate horizontal movement and preserve vertical scrolling',()=>{
 assert.equal(swipeDirection(-70,8),1);assert.equal(swipeDirection(70,8),-1);
 assert.equal(swipeDirection(30,0),0);assert.equal(swipeDirection(60,80),0);
 assert.equal(swipeDirection(48,0),-1);
});
