import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cartLimit, cartTotals} from '../dist/cart-model.js';

const products=[
  {id:'quote', price:null, stock:null},
  {id:'imported', price:null, stock:0},
  {id:'priced', price:5000, stock:3},
  {id:'sold-out', price:2000, stock:0},
];

test('unpriced listings can be saved while priced items respect stock',()=>{
  assert.equal(cartLimit(products[0]),99);
  assert.equal(cartLimit(products[1]),99);
  assert.equal(cartLimit(products[2]),3);
  assert.equal(cartLimit(products[3]),0);
  assert.equal(cartLimit(undefined),0);
});

test('a cart of unpriced listings needs confirmation rather than a zero price',()=>{
  assert.deepEqual(cartTotals(products,{quote:2,imported:1}),{subtotal:0,pendingCount:3});
});

test('mixed carts total only priced items and count pending quantities separately',()=>{
  assert.deepEqual(cartTotals(products,{quote:2,priced:2}),{subtotal:10000,pendingCount:2});
  assert.deepEqual(cartTotals(products,{priced:99,'sold-out':1,missing:1}),{subtotal:15000,pendingCount:0});
});
