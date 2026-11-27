// Shared helpers for the payment server code.
//
// REAL VALUES NEVER GO IN THIS FILE. Every setting below is read from
// Cloudflare: Pages project > Settings > Variables and Secrets.
// The full list of variable names is in the file  .dev.vars.example
//
//   SITE_URL (optional)            SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY      BKASH_BASE_URL  BKASH_APP_KEY  BKASH_APP_SECRET
//   BKASH_USERNAME  BKASH_PASSWORD NAGAD_BASE_URL  NAGAD_MERCHANT_ID  NAGAD_MERCHANT_NUMBER
//   NAGAD_MERCHANT_PRIVATE_KEY     NAGAD_PG_PUBLIC_KEY
//   RESEND_API_KEY  EMAIL_FROM     STORE_NAME (optional)

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

// Public address of the site (used to build the callback address)
export const siteUrl = (env, request) =>
  (env.SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');

export const supabaseReady = (env) => !!(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
