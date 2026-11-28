import { json } from '../../_lib/config.js';
import { staffOnly } from '../../_lib/auth.js';
import { googleConfigured, getConnection } from '../../_lib/google.js';

// Staff ask: is Google Drive set up and connected?
export async function onRequestGet({ request, env }) {
  const who = await staffOnly(env, request);
  if (who.error) return who.error;
  const configured = googleConfigured(env);
  const row = configured ? await getConnection(env) : null;
  return json({ configured, connected: !!(row?.refresh_token && row?.folder_id), canConnect: ['developer', 'owner'].includes(who.role) });
}
