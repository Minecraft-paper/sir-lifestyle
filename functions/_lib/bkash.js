// bKash "Tokenized Checkout" (hosted payment page).
// Flow: grant token > create payment > customer pays on bKash > callback > execute payment.
// Check endpoint details against bKash's own developer docs when you get your sandbox keys.

export const label = 'bKash';

export const isConfigured = (env) =>
  !!(env.BKASH_BASE_URL && env.BKASH_APP_KEY && env.BKASH_APP_SECRET && env.BKASH_USERNAME && env.BKASH_PASSWORD);

const base = (env) => env.BKASH_BASE_URL.replace(/\/+$/, '');

async function grantToken(env) {
  const res = await fetch(`${base(env)}/tokenized/checkout/token/grant`, {
    signal: AbortSignal.timeout(8000),
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      username: env.BKASH_USERNAME,
      password: env.BKASH_PASSWORD,
    },
    body: JSON.stringify({ app_key: env.BKASH_APP_KEY, app_secret: env.BKASH_APP_SECRET }),
  });
  const j = await res.json().catch(() => ({}));
  if (!j.id_token) throw new Error(j.statusMessage || 'Could not connect to bKash.');
  return j.id_token;
}

const call = async (env, token, path, body) => {
  const res = await fetch(`${base(env)}/tokenized/checkout/${path}`, {
    signal: AbortSignal.timeout(8000),
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: token,
      'X-APP-Key': env.BKASH_APP_KEY,
    },
    body: JSON.stringify(body),
  });
  return res.json().catch(() => ({}));
};

// Starts a payment. Returns the bKash page the customer must be sent to.
export async function createPayment(env, { order, callbackUrl }) {
  const token = await grantToken(env);
  const j = await call(env, token, 'create', {
    mode: '0011',
    payerReference: String(order.shipping_address?.phone || order.id),
    callbackURL: callbackUrl,
    amount: Number(order.total).toFixed(2),
    currency: 'BDT',
    intent: 'sale',
    merchantInvoiceNumber: order.id,
  });
  if (j.statusCode !== '0000' || !j.bkashURL) throw new Error(j.statusMessage || 'bKash could not start the payment.');
  return { url: j.bkashURL, ref: j.paymentID };
}

// Called when bKash sends the customer back. Never trusts the redirect alone.
export async function verifyPayment(env, { order, query }) {
  const paymentID = query.get('paymentID');
  const status = query.get('status');
  if (!paymentID || paymentID !== order.payment_details?.gateway_payment_id) return { ok: false, reason: 'payment_mismatch' };
  if (status !== 'success') return { ok: false, reason: status || 'failure' };

  const token = await grantToken(env);
  let r = await call(env, token, 'execute', { paymentID });
  if (!(r.statusCode === '0000' && r.transactionStatus === 'Completed')) {
    r = await call(env, token, 'payment/status', { paymentID }); // maybe already executed: ask bKash
  }
  if (r.transactionStatus !== 'Completed' || !r.trxID) return { ok: false, reason: r.statusMessage || 'not_completed' };
  if (r.merchantInvoiceNumber !== order.id) return { ok: false, reason: 'invoice_mismatch' };
  return { ok: true, trxId: r.trxID, amount: Number(r.amount) };
}
