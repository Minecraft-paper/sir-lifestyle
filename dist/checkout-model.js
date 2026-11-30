export const BAG_KEY = 'sir-lifestyle-bag';
export const money = n => '৳ ' + new Intl.NumberFormat('en-BD', {minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2}).format(Number(n || 0));

export function checkoutLines(products, bag) {
  const ready = [], pending = [], unavailable = [];
  for (const [id, qty] of Object.entries(bag || {})) {
    const product = products.find(p => p.id === id);
    const line = {id, qty, product};
    if (!product || !Number.isInteger(qty) || qty < 1 || qty > 99 || !Number.isSafeInteger(Number(product.databaseId))) unavailable.push(line);
    else if (product.price == null || Number(product.price) <= 0) pending.push(line);
    else if (product.stock < qty) unavailable.push(line);
    else ready.push(line);
  }
  return {ready, pending, unavailable, subtotal: Math.round(ready.reduce((sum, l) => sum + Number(l.product.price) * l.qty, 0) * 100) / 100};
}

export function normalizeDelivery(values) {
  const clean = key => String(values[key] || '').trim().replace(/\s+/g, ' ');
  let phone = clean('phone').replace(/[\s()-]/g, '');
  if (phone.startsWith('+88')) phone = phone.slice(3);
  else if (phone.startsWith('88')) phone = phone.slice(2);
  return {name: clean('name'), phone, region: clean('region'), city: clean('city'), address: clean('address'), notes: clean('notes')};
}

export function deliveryError(s) {
  if (s.name.length < 2 || s.name.length > 100) return 'Enter the recipient’s full name.';
  if (!/^01[3-9]\d{8}$/.test(s.phone)) return 'Enter a valid Bangladesh mobile number, such as 01712345678.';
  if (!['dhaka', 'outside'].includes(s.region)) return 'Choose your delivery area.';
  if (s.city.length < 2 || s.city.length > 80) return 'Enter your district or city.';
  if (s.address.length < 10 || s.address.length > 500) return 'Enter your complete address, including road, house and area.';
  if (s.notes.length > 500) return 'Keep delivery notes within 500 characters.';
  return '';
}


// ---------- Cash on Delivery ----------
// The shop's database (place_order) reads every price and the stock itself, so the request only says
// which products and how many, plus where to deliver.
export const CASH = 'Cash on Delivery';
export const REGIONS = {dhaka: 'Inside Dhaka city', outside: 'Outside Dhaka city'};

export function cashOrderRequest(ready, delivery, attemptKey) {
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attemptKey||''))throw new Error('Refresh checkout and try again.');
  return {
    p_items: ready.map(line => ({product_id: Number(line.product.databaseId), qty: line.qty})),
    p_shipping: {
      name: delivery.name, phone: delivery.phone, address: delivery.address, city: delivery.city,
      region: REGIONS[delivery.region] || '', notes: delivery.notes || '',
    },
    p_payment_method: CASH,
    p_payment_details: {idempotency_key:attemptKey},
  };
}

const ATTEMPT_KEY='sir-checkout-attempt';
let lastAttempt;
// Persist only a digest and random key, never the recipient's delivery details.
export async function checkoutAttemptKey(ready,delivery,userId,storage){
  const request=cashOrderRequest(ready,delivery,'00000000-0000-4000-8000-000000000000');
  request.p_items.sort((a,b)=>a.product_id-b.product_id);
  const bytes=new TextEncoder().encode(JSON.stringify([userId,request]));
  const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  let saved;
  try{saved=JSON.parse(storage?.getItem(ATTEMPT_KEY)||'null');}catch{}
  const previous=[saved,lastAttempt].find(value=>value?.fingerprint===fingerprint&&/^[0-9a-f-]{36}$/i.test(value.key));
  lastAttempt=previous||{fingerprint,key:crypto.randomUUID()};
  try{storage?.setItem(ATTEMPT_KEY,JSON.stringify(lastAttempt));}catch{}
  return lastAttempt.key;
}

export function clearCheckoutAttempt(storage){
  lastAttempt=undefined;
  try{storage?.removeItem(ATTEMPT_KEY);}catch{}
}

// After ordering, only the ordered items leave the cart; items waiting for a price stay.
export function bagWithout(bag, lines) {
  const next = {...bag};
  for (const line of lines) delete next[line.id];
  return next;
}

// The ordering function is missing until the shop's database update is applied.
export const orderingClosed = error => error?.code === 'PGRST202' || /could not find the function/i.test(error?.message || '');
