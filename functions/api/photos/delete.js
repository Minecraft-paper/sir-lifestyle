import { json } from '../../_lib/config.js';
import { staffOnly } from '../../_lib/auth.js';
import { deleteFile, PHOTO_ID } from '../../_lib/google.js';
import {readJson,BodyError} from '../../_lib/body.js';

// Staff remove a photo from the Drive folder (when a product is deleted or its photo replaced)
export async function onRequestPost({ request, env }) {
  const who = await staffOnly(env, request);
  if (who.error) return who.error;
  let body;
  try { body = await readJson(request); } catch(error) { return json({ error: 'Bad request.' },error instanceof BodyError?error.status:400); }
  const id = String(body?.url || '').replace(/^\/img\//, '');
  if (!PHOTO_ID.test(id)) return json({ error: 'Not a shop photo.' }, 400);
  try { const ok=await deleteFile(env,id);return json({ok},ok?200:404); } catch { return json({ ok: false },502); }
}
