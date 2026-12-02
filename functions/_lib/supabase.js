// Talks to Supabase with the SERVICE ROLE key (server only, never sent to the browser).

const base = (env) => env.SUPABASE_URL.replace(/\/+$/, '');

const rest = (env, path, init = {}) =>
  fetch(`${base(env)}/rest/v1/${path}`, {
    signal: AbortSignal.timeout(8000),
    ...init,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

// Returns the signed-in user for a browser access token, or null
export async function userFromToken(env, token) {
  const r = await fetch(`${base(env)}/auth/v1/user`, {
    signal: AbortSignal.timeout(8000),
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` },
  });
  return r.ok ? r.json() : null;
}

export async function getOrder(env, id) {
  const r = await rest(env, `orders?id=eq.${encodeURIComponent(id)}&select=*`);
  const rows = await r.json().catch(() => []);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function mergePaymentDetails(env, order, patch) {
  const merged = { ...(order.payment_details || {}), ...patch };
  await rest(env, `orders?id=eq.${encodeURIComponent(order.id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ payment_details: merged }),
  });
  return merged;
}

// Calls the database function that checks the amount and marks the order Paid
export async function markPaid(env, { orderId, amount, reference, provider }) {
  const r = await rest(env, 'rpc/mark_order_paid', {
    method: 'POST',
    body: JSON.stringify({ p_order_id: orderId, p_amount: amount, p_reference: reference, p_provider: provider }),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.message || 'Could not mark the order as paid.');
  }
}

// Role of a signed-in user ('developer' | 'owner' | 'merchant' | 'customer'), or null
export async function getRole(env, userId) {
  const r = await rest(env, `profiles?id=eq.${encodeURIComponent(userId)}&select=role`);
  const rows = await r.json().catch(() => []);
  return Array.isArray(rows) && rows[0] ? rows[0].role : null;
}

// Private values kept in the integration_tokens table (service key only, never readable from the browser)
export async function getSecret(env, name) {
  const r = await rest(env, `integration_tokens?name=eq.${encodeURIComponent(name)}&select=value`);
  const rows = await r.json().catch(() => []);
  return Array.isArray(rows) && rows[0] ? rows[0].value : null;
}

export async function saveSecret(env, name, value) {
  const r = await rest(env, 'integration_tokens?on_conflict=name', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ name, value, updated_at: new Date().toISOString() }),
  });
  if (!r.ok) throw new Error('Could not save the Google connection.');
}

export async function saveOAuthState(env,hash,value){
  const expired=new URLSearchParams({name:'like.oauth:drive:*','value->>kind':'eq.drive_oauth','value->>expires_at':'lt.'+new Date().toISOString()});
  const cleanup=await rest(env,'integration_tokens?'+expired,{method:'DELETE'});
  if(!cleanup.ok)throw new Error('Could not prepare Google connection.');
  await saveSecret(env,'oauth:drive:'+hash,value);
}

// DELETE ... RETURNING makes consumption atomic across concurrent callbacks.
export async function consumeOAuthState(env,hash,browserHash){
  const query=new URLSearchParams({name:'eq.oauth:drive:'+hash,'value->>kind':'eq.drive_oauth','value->>browser_hash':'eq.'+browserHash,'value->>expires_at':'gt.'+new Date().toISOString(),select:'value'});
  const response=await rest(env,'integration_tokens?'+query,{method:'DELETE',headers:{Prefer:'return=representation'}});
  if(!response.ok)throw new Error('Could not verify Google connection.');
  const rows=await response.json();
  return Array.isArray(rows)?rows[0]?.value:null;
}
