import { json } from '../../_lib/config.js';
import { staffOnly } from '../../_lib/auth.js';
import { uploadImage, sniffImage, DriveError, MAX_BYTES } from '../../_lib/google.js';

// Copies an existing photo (from the site's backup storage or an old Google link) into Google Drive.
// Only addresses we know are allowed, so this cannot be used to fetch arbitrary websites.
const allowedHosts = (env) => ['lh3.googleusercontent.com', new URL(env.SUPABASE_URL).host];

export async function onRequestPost({ request, env }) {
  const who = await staffOnly(env, request);
  if (who.error) return who.error;
  let target;
  try { target = new URL((await request.json()).url); } catch { return json({ error: 'Bad request.' }, 400); }
  if (target.protocol !== 'https:' || !allowedHosts(env).includes(target.host)) return json({ error: 'That address is not allowed.' }, 400);
  // only the shop's own public photo folder on the database host, never other files stored there
  if (target.host !== 'lh3.googleusercontent.com' && !target.pathname.startsWith('/storage/v1/object/public/product-images/')) return json({ error: 'That address is not allowed.' }, 400);

  // a redirect could lead anywhere, so it is refused instead of followed
  let res;
  try { res = await fetch(target.toString(), { redirect: 'error' }); } catch { return json({ error: 'Could not download that photo.' }, 502); }
  if (!res.ok) return json({ error: 'Could not download that photo.' }, 502);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_BYTES) return json({ error: 'Photo is empty or too big.' }, 413);
  const type = sniffImage(bytes);
  if (!type) return json({ error: 'That file is not a JPG, PNG or WebP photo.' }, 415);

  try {
    return json({ url: `/img/${await uploadImage(env, bytes, type)}` });
  } catch (err) {
    if (err instanceof DriveError && (err.code === 'not_connected' || err.code === 'reconnect')) return json({ error: 'drive_not_connected', message: err.message }, 409);
    return json({ error: err.message || 'Photo copy failed.' }, 502);
  }
}
