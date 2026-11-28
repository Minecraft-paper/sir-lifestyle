import test from 'node:test';
import assert from 'node:assert/strict';
import {checkoutLines, normalizeDelivery, deliveryError, money} from '../dist/checkout-model.js';

test('checkout keeps pending prices and unavailable stock out of the priced subtotal', () => {
  const products = [
    {id:'a', databaseId:1, price:5000, stock:3},
    {id:'b', databaseId:2, price:null, stock:0},
    {id:'c', databaseId:3, price:2000, stock:0},
  ];
  const cart = checkoutLines(products, {a:2, b:1, c:1});
  assert.equal(cart.subtotal, 10000);
  assert.deepEqual(cart.ready.map(l=>l.id), ['a']);
  assert.deepEqual(cart.pending.map(l=>l.id), ['b']);
  assert.deepEqual(cart.unavailable.map(l=>l.id), ['c']);
  const unknown = checkoutLines(products, {b:1});
  assert.equal(unknown.ready.length, 0);
  assert.equal(unknown.pending.length, 1);
});

test('invalid cart quantities and missing products cannot inflate a checkout total', () => {
  const products = [{id:'a',databaseId:1,price:5000,stock:200}];
  for (const qty of [-1, 0, 1.5, '2', 100]) {
    assert.equal(checkoutLines(products, {a:qty}).subtotal, 0);
  }
  assert.equal(checkoutLines(products, {missing:1}).subtotal, 0);
  assert.equal(money(5000.5), '৳ 5,000.50');
});

test('Bangladesh delivery details accept local and international phone formats', () => {
  for (const phone of ['01712345678', '+880 1712-345678', '8801712345678']) {
    const address = normalizeDelivery({name:'  Ayesha   Rahman ',phone,region:'dhaka',city:'Dhaka',address:'House 12, Road 3, Dhanmondi'});
    assert.equal(address.phone, '01712345678');
    assert.equal(address.name, 'Ayesha Rahman');
    assert.equal(deliveryError(address), '');
  }
});

test('delivery review rejects invalid phone numbers and incomplete addresses', () => {
  const valid = normalizeDelivery({name:'Ayesha Rahman',phone:'01712345678',region:'outside',city:'Sylhet',address:'House 12, Road 3, Zindabazar'});
  assert.match(deliveryError({...valid,phone:'01112345678'}), /mobile number/);
  assert.match(deliveryError({...valid,region:''}), /delivery area/);
  assert.match(deliveryError({...valid,address:'Road 3'}), /complete address/);
  assert.match(deliveryError({...valid,notes:'a'.repeat(501)}), /500/);
});
