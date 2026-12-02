import { json, siteUrl, supabaseReady } from '../../_lib/config.js';
import { providers } from '../../_lib/providers.js';
import { userFromToken, getOrder, mergePaymentDetails } from '../../_lib/supabase.js';
import {readJson,BodyError} from '../../_lib/body.js';

// Browser calls this with { orderId, provider } to get the bKash/Nagad page to send the customer to.
export async function onRequestPost({ request, env }) {
  if (!supabaseReady(env)) return json({ error: 'Online payment is not set up yet.' }, 500);

  const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const user = token ? await userFromToken(env, token) : null;
  if (!user) return json({ error: 'Please sign in again.' }, 401);

  let body;
  try { body = await readJson(request); } catch(error) { return json({ error: 'Bad request.' },error instanceof BodyError?error.status:400); }

  const provider = body&&Object.hasOwn(providers,body.provider)?providers[body.provider]:null;
  if (!provider || !provider.isConfigured(env)) return json({ error: 'This payment method is not available online yet.' }, 400);

  const order = await getOrder(env, String(body.orderId || ''));
  if (!order || order.user_id !== user.id) return json({ error: 'Order not found.' }, 404);
  if (String(order.payment_method).toLowerCase() !== body.provider) return json({ error: 'Payment method does not match the order.' }, 400);
  if (order.payment_status === 'Paid') return json({ error: 'This order is already paid.' }, 400);
  if (order.status === 'Cancelled') return json({ error: 'This order was cancelled.' }, 400);

  const callbackUrl = `${siteUrl(env, request)}/api/pay/callback/${body.provider}/${encodeURIComponent(order.id)}`;
  try {
    // The amount always comes from the database, never from the browser
    const { url, ref } = await provider.createPayment(env, {
      order, callbackUrl, ip: request.headers.get('CF-Connecting-IP') || '',
    });
    await mergePaymentDetails(env, order, { method: provider.label, online: true, gateway_payment_id: ref, last_attempt: 'started' });
    return json({ url });
  } catch {
    return json({ error: 'Could not start the payment. Please try again or contact the shop.' }, 502);
  }
}
