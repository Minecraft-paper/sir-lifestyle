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
  assert.equal(money(0.49), '৳ 0.49');
  assert.equal(money(0.01), '৳ 0.01');
  assert.equal(money(9999999999.99), '৳ 9,999,999,999.99');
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

test('a Cash on Delivery order sends product ids, quantities and delivery details only', async () => {
  const {cashOrderRequest} = await import('../dist/checkout-model.js');
  const products = [{id:'db-4',databaseId:4,price:5000,stock:3},{id:'ig-x',databaseId:null,price:null,stock:0}];
  const cart = checkoutLines(products, {'db-4':2,'ig-x':1});
  const delivery = normalizeDelivery({name:'Ayesha Rahman',phone:'+880 1712-345678',region:'dhaka',city:'Dhaka',address:'House 12, Road 3, Dhanmondi',notes:'Call first'});
  const key='12345678-1234-4123-8123-123456789abc';
  assert.deepEqual(cashOrderRequest(cart.ready, delivery,key), {
    p_items:[{product_id:4,qty:2}],
    p_shipping:{name:'Ayesha Rahman',phone:'01712345678',address:'House 12, Road 3, Dhanmondi',city:'Dhaka',region:'Inside Dhaka city',notes:'Call first'},
    p_payment_method:'Cash on Delivery',
    p_payment_details:{idempotency_key:key},
  });
});

test('after ordering, only the ordered items leave the cart', async () => {
  const {bagWithout} = await import('../dist/checkout-model.js');
  const products = [{id:'db-4',databaseId:4,price:5000,stock:3},{id:'ig-x',databaseId:null,price:null,stock:0}];
  const cart = checkoutLines(products, {'db-4':2,'ig-x':1});
  assert.deepEqual(bagWithout({'db-4':2,'ig-x':1}, cart.ready), {'ig-x':1});
});

test('a missing ordering function means ordering has not opened yet', async () => {
  const {orderingClosed} = await import('../dist/checkout-model.js');
  assert.ok(orderingClosed({code:'PGRST202',message:'Could not find the function public.place_order'}));
  assert.ok(!orderingClosed({code:'42501',message:'permission denied for function place_order'}));
  assert.ok(!orderingClosed({code:'22023',message:'Your cart is empty.'}));
  assert.ok(!orderingClosed(null));
});

test('checkout retries and refreshes reuse a key without storing delivery details',async()=>{
  const {checkoutAttemptKey,clearCheckoutAttempt,cashOrderRequest}=await import('../dist/checkout-model.js');
  const rows=new Map(),storage={getItem:key=>rows.get(key),setItem:(key,value)=>rows.set(key,value),removeItem:key=>rows.delete(key)};
  const ready=[{product:{databaseId:4},qty:2}],delivery=normalizeDelivery({name:'Test Buyer',phone:'01712345678',region:'dhaka',city:'Dhaka',address:'House 1, Road 2'});
  const first=await checkoutAttemptKey(ready,delivery,'buyer-1',storage);
  assert.equal(await checkoutAttemptKey(ready,delivery,'buyer-1',storage),first);
  const freshModule=await import('../dist/checkout-model.js?refresh-test');
  assert.equal(await freshModule.checkoutAttemptKey(ready,delivery,'buyer-1',storage),first);
  const stored=[...rows.values()][0];
  for(const sensitive of [delivery.name,delivery.phone,delivery.address,'buyer-1'])assert.equal(stored.includes(sensitive),false);
  assert.notEqual(await checkoutAttemptKey(ready,{...delivery,address:'House 2, Road 3'},'buyer-1',storage),first);
  assert.notEqual(await checkoutAttemptKey(ready,delivery,'buyer-2',storage),first);
  assert.throws(()=>cashOrderRequest(ready,delivery),/Refresh checkout/);
  clearCheckoutAttempt(storage);assert.equal(rows.size,0);
  const broken={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');}};
  const memory=await checkoutAttemptKey(ready,delivery,'buyer-1',broken);
  assert.equal(await checkoutAttemptKey(ready,delivery,'buyer-1',broken),memory);
  clearCheckoutAttempt(broken);
});
