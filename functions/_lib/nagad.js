// Nagad payment gateway (hosted payment page).
// Flow: initialize > complete > customer pays on Nagad > callback > verify payment.
//
// IMPORTANT: written from memory of Nagad's checkout API and NOT tested against Nagad.
// Check every endpoint, header and field name against Nagad's official documentation and
// sandbox before using it with real money. If Nagad's variables are not set in
// Cloudflare, this file stays switched off and Nagad uses the manual transaction-ID flow.
//
// Nagad requires RSA "PKCS#1 v1.5" encryption, which the Workers crypto API does not offer,
// so the encrypt/decrypt below is done by hand with BigInt. Signing uses the built-in crypto.

export const label = 'Nagad';

export const isConfigured = (env) =>
  !!(env.NAGAD_BASE_URL && env.NAGAD_MERCHANT_ID && env.NAGAD_MERCHANT_NUMBER &&
     env.NAGAD_MERCHANT_PRIVATE_KEY && env.NAGAD_PG_PUBLIC_KEY);

const base = (env) => env.NAGAD_BASE_URL.replace(/\/+$/, '');
const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- tiny RSA toolkit ----------
const pemToDer = (pem) => {
  const b64 = pem.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
};
const readTLV = (buf, pos) => {
  let len = buf[pos + 1];
  let off = pos + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + buf[off + i];
    off += n;
  }
  return { tag: buf[pos], start: off, end: off + len };
};
const kidsOf = (buf, tlv) => {
  const out = [];
  for (let p = tlv.start; p < tlv.end;) { const c = readTLV(buf, p); out.push(c); p = c.end; }
  return out;
};
const toBig = (bytes) => bytes.reduce((a, x) => (a << 8n) | BigInt(x), 0n);
const intOf = (buf, tlv) => toBig(buf.subarray(tlv.start, tlv.end));
const toBytes = (x, len) => {
  const out = new Uint8Array(len);
  for (let i = len - 1; i >= 0; i--) { out[i] = Number(x & 0xffn); x >>= 8n; }
  return out;
};
const modPow = (b, e, m) => {
  let r = 1n;
  b %= m;
  while (e > 0n) { if (e & 1n) r = (r * b) % m; e >>= 1n; b = (b * b) % m; }
  return r;
};
const byteLen = (n) => Math.ceil(n.toString(2).length / 8);

const parsePublicKey = (pem) => {
  const buf = pemToDer(pem);
  let kids = kidsOf(buf, readTLV(buf, 0));
  if (kids[0].tag === 0x30) kids = kidsOf(buf, readTLV(buf, kids[1].start + 1)); // SPKI wrapper
  return { n: intOf(buf, kids[0]), e: intOf(buf, kids[1]) };
};
const parsePrivateKey = (pem) => {
  const buf = pemToDer(pem);
  let kids = kidsOf(buf, readTLV(buf, 0));
  if (kids[1].tag === 0x30) kids = kidsOf(buf, readTLV(buf, kids[2].start)); // PKCS#8 wrapper
  const [, n, e, d, p, q, dp, dq, qinv] = kids.map((k) => intOf(buf, k));
  return { n, e, d, p, q, dp, dq, qinv };
};

const encrypt = (text, publicPem) => {
  const k = parsePublicKey(publicPem);
  const len = byteLen(k.n);
  const msg = enc.encode(text);
  if (msg.length > len - 11) throw new Error('Nagad payload is too long.');
  const em = new Uint8Array(len);
  em[1] = 2;
  const ps = crypto.getRandomValues(new Uint8Array(len - msg.length - 3));
  for (let i = 0; i < ps.length; i++) if (ps[i] === 0) ps[i] = 1 + (i % 255);
  em.set(ps, 2);
  em.set(msg, 3 + ps.length); // em[2 + ps.length] stays 0 (separator)
  const c = modPow(toBig(em), k.e, k.n);
  return btoa(String.fromCharCode(...toBytes(c, len)));
};

const decrypt = (b64, privatePem) => {
  const k = parsePrivateKey(privatePem);
  const c = toBig(Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)));
  const m1 = modPow(c % k.p, k.dp, k.p); // CRT = faster
  const m2 = modPow(c % k.q, k.dq, k.q);
  let h = (k.qinv * (m1 - m2)) % k.p;
  if (h < 0n) h += k.p;
  const em = toBytes(m2 + h * k.q, byteLen(k.n));
  if (em[0] !== 0 || em[1] !== 2) throw new Error('Could not read the Nagad response.');
  return dec.decode(em.subarray(em.indexOf(0, 2) + 1));
};

const sign = async (text, privatePem) => {
  const key = await crypto.subtle.importKey(
    'pkcs8', pemToDer(privatePem), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
};

// ---------- gateway calls ----------
const stamp = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().replace(/[-:T]/g, '').slice(0, 14);
const randomHex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const nagadOrderId = (id) => id.replace(/[^A-Za-z0-9]/g, '');
const headers = (ip) => ({
  'Content-Type': 'application/json',
  'X-KM-Api-Version': 'v-0.2.0',
  'X-KM-IP-V4': ip || '127.0.0.1',
  'X-KM-Client-Type': 'PC_WEB',
});
const post = async (url, body, ip) => {
  const res = await fetch(url, { method: 'POST', headers: headers(ip), body: JSON.stringify(body) });
  return res.json().catch(() => ({}));
};

export async function createPayment(env, { order, callbackUrl, ip }) {
  const merchantId = env.NAGAD_MERCHANT_ID;
  const pgKey = env.NAGAD_PG_PUBLIC_KEY;
  const myKey = env.NAGAD_MERCHANT_PRIVATE_KEY;
  const orderId = nagadOrderId(order.id);
  const dateTime = stamp();

  // 1. initialize
  const s1 = JSON.stringify({ merchantId, datetime: dateTime, orderId, challenge: randomHex(20) });
  const init = await post(`${base(env)}/check-out/initialize/${merchantId}/${orderId}`, {
    accountNumber: env.NAGAD_MERCHANT_NUMBER,
    dateTime,
    sensitiveData: encrypt(s1, pgKey),
    signature: await sign(s1, myKey),
  }, ip);
  if (!init.sensitiveData) throw new Error(init.message || init.reason || 'Nagad could not start the payment.');
  const { paymentReferenceId, challenge } = JSON.parse(decrypt(init.sensitiveData, myKey));

  // 2. complete
  const s2 = JSON.stringify({ merchantId, orderId, currencyCode: '050', amount: String(Number(order.total)), challenge });
  const done = await post(`${base(env)}/check-out/complete/${paymentReferenceId}`, {
    sensitiveData: encrypt(s2, pgKey),
    signature: await sign(s2, myKey),
    merchantCallbackURL: callbackUrl,
    additionalMerchantInfo: { orderRef: order.id },
  }, ip);
  if (done.status !== 'Success' || !done.callBackUrl) throw new Error(done.message || done.reason || 'Nagad could not start the payment.');
  return { url: done.callBackUrl, ref: paymentReferenceId };
}

export async function verifyPayment(env, { order, query, ip }) {
  const ref = query.get('payment_ref_id');
  if (!ref || ref !== order.payment_details?.gateway_payment_id) return { ok: false, reason: 'payment_mismatch' };
  const res = await fetch(`${base(env)}/verify/payment/${ref}`, { headers: headers(ip) });
  const r = await res.json().catch(() => ({}));
  if (r.status !== 'Success') return { ok: false, reason: r.status || query.get('status') || 'not_completed' };
  if (r.orderId !== nagadOrderId(order.id)) return { ok: false, reason: 'order_mismatch' };
  return { ok: true, trxId: r.issuerPaymentRefNo, amount: Number(r.amount) };
}
