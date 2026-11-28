import { siteUrl, supabaseReady } from '../../_lib/config.js';
import { getRole } from '../../_lib/supabase.js';
import {
  googleConfigured, checkState, exchangeCode, getConnection, saveConnection,
  folderUsable, createFolder, resetCache, SCOPE,
} from '../../_lib/google.js';

// Google sends the owner back here after they approve (or refuse). Address: /api/google/callback
export async function onRequestGet({ request, env }) {
  const site = siteUrl(env, request);
  const back = (state) => Response.redirect(`${site}/merchant-portal?drive=${state}`, 302);
  if (!googleConfigured(env) || !supabaseReady(env)) return back('error');

  const q = new URL(request.url).searchParams;
  if (q.get('error')) return back('denied');

  const uid = await checkState(env, q.get('state'));           // proves an owner started this
  if (!uid || !['developer', 'owner'].includes(await getRole(env, uid))) return back('error');

  const tok = await exchangeCode(env, site, q.get('code') || '');
  if (!tok.access_token || !tok.refresh_token) return back('error');
  if (!String(tok.scope || '').split(' ').includes(SCOPE)) return back('denied'); // permission box was unticked

  try {
    const old = await getConnection(env);
    const folderId = (await folderUsable(tok.access_token, old?.folder_id)) ? old.folder_id : await createFolder(tok.access_token);
    await saveConnection(env, { refresh_token: tok.refresh_token, folder_id: folderId, connected_at: new Date().toISOString() });
    resetCache();
  } catch {
    return back('error');
  }
  return back('connected');
}
