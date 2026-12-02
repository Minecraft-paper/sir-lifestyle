import { siteUrl, supabaseReady } from '../../../../_lib/config.js';
import { providers } from '../../../../_lib/providers.js';
import { getOrder, mergePaymentDetails, markPaid } from '../../../../_lib/supabase.js';
import { sendPaymentEmail } from '../../../../_lib/notify.js';

// bKash / Nagad send the customer back here after they pay (or fail / cancel).
// Address: /api/pay/callback/<bkash|nagad>/<orderId>
export async function onRequest(context) {
  const { request, env, params } = context;
  const orderId=typeof params.order==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(params.order)?params.order:null;
  const site = siteUrl(env, request);
  const back = (state) =>
    Response.redirect(`${site}/orders?pay=${state}&order=${encodeURIComponent(orderId||'')}`, 302);

  const provider = Object.hasOwn(providers,params.provider)?providers[params.provider]:null;
  if (!orderId || !provider || !provider.isConfigured(env) || !supabaseReady(env)) return back('failed');

  const order = await getOrder(env, orderId);
  if (!order) return back('failed');
  // Only an order whose online payment was started through /api/pay/create, with this same provider,
  // can be updated here. Anyone can open this address, so other orders are never touched or emailed.
  if (String(order.payment_method || '').toLowerCase() !== params.provider || !order.payment_details?.gateway_payment_id) return back('failed');
  if (order.payment_status === 'Paid') return back('success'); // page refreshed, already done

  // Ask the gateway server-to-server whether the money really arrived
  let result;
  try {
    result = await provider.verifyPayment(env, {
      order, query: new URL(request.url).searchParams, ip: request.headers.get('CF-Connecting-IP') || '',
    });
  } catch (err) {
    result = { ok: false, reason: err.message };
  }

  if (!result.ok) {
    // Not paid: the order simply stays "Waiting for payment"
    await mergePaymentDetails(env, order, {
      last_attempt: 'failed',
      last_attempt_reason: String(result.reason || '').slice(0, 120),
      last_attempt_at: new Date().toISOString(),
    });
    context.waitUntil(sendPaymentEmail(env, order, { kind: 'failed', provider: provider.label, site }));
    return back('failed');
  }

  try {
    await markPaid(env, { orderId: order.id, amount: result.amount, reference: result.trxId, provider: provider.label });
  } catch (err) {
    // Money arrived but the order could not be marked paid (cancelled, amount mismatch...): flag it for a human
    await mergePaymentDetails(env, order, { gateway_ref: result.trxId, needs_attention: true, attention_reason: err.message });
    return back('review');
  }

  context.waitUntil(sendPaymentEmail(env, order, { kind: 'paid', provider: provider.label, trxId: result.trxId, site }));
  return back('success');
}
