import { json } from '../../_lib/config.js';
import { staffOnly } from '../../_lib/auth.js';
import { googleConfigured, uploadImage, sniffImage, DriveError, MAX_BYTES } from '../../_lib/google.js';
import {readLimitedBody,BodyError} from '../../_lib/body.js';

// Staff upload a product photo (raw image bytes). It is saved in the shop's Google Drive.
// 409 means "Drive is not connected": the site then keeps using its backup storage.
export async function onRequestPost({ request, env }) {
  const who = await staffOnly(env, request);
  if (who.error) return who.error;
  if (!googleConfigured(env)) return json({ error: 'drive_not_connected', message: 'Google Drive is not set up yet.' }, 409);

  let bytes;
  try{bytes=await readLimitedBody(request,MAX_BYTES);}catch(error){return json({error:error instanceof BodyError?error.message:'Photo upload failed.'},error instanceof BodyError?error.status:400);}
  if (bytes.length === 0) return json({ error: 'Empty file.' }, 400);
  if (bytes.length > MAX_BYTES) return json({ error: 'That photo is too big (5 MB maximum).' }, 413);
  const type = sniffImage(bytes);
  if (!type) return json({ error: 'Please upload a JPG, PNG or WebP photo.' }, 415);

  try {
    return json({ url: `/img/${await uploadImage(env, bytes, type)}` });
  } catch (err) {
    if (err instanceof DriveError && (err.code === 'not_connected' || err.code === 'reconnect')) {
      return json({ error: 'drive_not_connected', message: err.message }, 409);
    }
    return json({ error: 'Photo upload failed. Please try again.' }, 502);
  }
}
