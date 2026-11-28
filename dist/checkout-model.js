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

