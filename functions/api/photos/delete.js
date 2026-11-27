import { json } from '../../_lib/config.js';
import { staffOnly } from '../../_lib/auth.js';
import { deleteFile, PHOTO_ID } from '../../_lib/google.js';

// Staff remove a photo from the Drive folder (when a product is deleted or its photo replaced)
export async function onRequestPost({ request, env }) {
  const who = await staffOnly(env, request);
  if (who.error) return who.error;
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const id = String(body.url || '').replace(/^\/img\//, '');
  if (!PHOTO_ID.test(id)) return json({ error: 'Not a shop photo.' }, 400);
  try { return json({ ok: await deleteFile(env, id) }); } catch { return json({ ok: false }); }
}
