// Emails the buyer a payment notification (with transaction ID) through Resend.
import { STORE_NAME } from '../../src/config.js'; // shop name comes from src/config.js

// Skipped silently when RESEND_API_KEY / EMAIL_FROM are not set or the buyer has no email.

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function sendPaymentEmail(env, order, { kind, provider, trxId, site }) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !order.email) return;
  const store = env.STORE_NAME || STORE_NAME;
  const name = esc(order.shipping_address?.name || 'there');

  const paid = kind === 'paid';
  const subject = paid ? `Payment received - order ${order.id}` : `Payment not completed - order ${order.id}`;
  const html = paid
    ? `<p>Hi ${name},</p>
       <p>We received your payment for order <b>${esc(order.id)}</b>. Thank you!</p>
       <ul>
         <li>Amount: <b>৳${esc(order.total)}</b></li>
         <li>Paid with: <b>${esc(provider)}</b></li>
         <li>Transaction ID: <b>${esc(trxId)}</b></li>
       </ul>
       <p>We will contact you about delivery. Regards, ${esc(store)}</p>`
    : `<p>Hi ${name},</p>
       <p>Your ${esc(provider)} payment for order <b>${esc(order.id)}</b> was not completed, so the order is marked
       <b>Waiting for payment</b>. You can finish paying any time from <a href="${esc(site)}/orders">My Orders</a>.</p>
       <p>Regards, ${esc(store)}</p>`;

  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [order.email], subject, html }),
  }).catch(() => {});
}
