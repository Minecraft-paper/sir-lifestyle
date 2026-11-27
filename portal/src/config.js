// PUBLIC store settings. Safe to keep in GitHub because every visitor can see this file.
// Passwords, API keys and secrets do NOT go here. They live in Cloudflare (see .dev.vars.example).

export const STORE_NAME = 'SIR Lifestyle'; // the ONE place to change the shop name (site header, login box, receipt emails)

// Payment methods offered at checkout (the text must stay exactly like this)
export const PAYMENTS = ['Cash on Delivery', 'bKash', 'Nagad'];

// Used ONLY while bKash / Nagad are not switched on online yet. The customer sends money to this
// number and types the transaction ID, and you confirm it in the portal. Replace the placeholders.
export const MANUAL_PAY_NUMBERS = {
  bKash: 'BKASH_PERSONAL_OR_MERCHANT_NUMBER',
  Nagad: 'NAGAD_PERSONAL_OR_MERCHANT_NUMBER',
};
