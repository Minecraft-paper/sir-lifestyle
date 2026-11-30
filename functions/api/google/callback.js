import { siteUrl, supabaseReady } from '../../_lib/config.js';
import { getRole } from '../../_lib/supabase.js';
import {
  googleConfigured, checkState, exchangeCode, getConnection, saveConnection,
  folderUsable, createFolder, resetCache, SCOPE,
  browserNonce,oauthCookie,
} from '../../_lib/google.js';

// Google sends the owner back here after they approve (or refuse). Address: /api/google/callback
export async function onRequestGet({ request, env }) {
  const site = siteUrl(env, request);
  const back = (state) => new Response(null,{status:302,headers:{Location:`${site}/merchant-portal/?drive=${state}`,'Cache-Control':'no-store','Set-Cookie':oauthCookie()}});
  if (!googleConfigured(env) || !supabaseReady(env)) return back('error');

  const q = new URL(request.url).searchParams;
  let uid;
  try{uid=await checkState(env,q.get('state'),browserNonce(request));}catch{return back('error');}
  if (!uid || !['developer', 'owner'].includes(await getRole(env, uid))) return back('error');
  if(q.get('error'))return back('denied');

  let tok;
  try{tok=await exchangeCode(env, site, q.get('code') || '');}catch{return back('error');}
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
