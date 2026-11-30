// Saves shop photos in the shop's Google Drive.
//
// How it works: the owner connects the shop's Google account ONCE (portal button). Google gives us a
// long-lived "refresh token", saved in the private table integration_tokens. Whenever a photo is uploaded
// we swap it for a short access token and write the file into one Drive folder that the app created.
// The scope is drive.file, so this app can only ever see files it created itself, never the rest of the Drive.
import { STORE_NAME } from '../../portal/src/config.js';
import { getSecret, saveSecret,saveOAuthState,consumeOAuthState } from './supabase.js';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
export const SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_ID = /^[A-Za-z0-9_-]{10,100}$/;
const KEY = 'google_drive';
const enc = new TextEncoder();

export class DriveError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

export const googleConfigured = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
export const redirectUri = (site) => `${site}/api/google/callback`;

// ---------- connection state ----------
export const getConnection = (env) => getSecret(env, KEY);
export const saveConnection = (env, value) => saveSecret(env, KEY, value);
let cache = { token: null, exp: 0 };
export const resetCache = () => { cache = { token: null, exp: 0 }; };

// A distinct HttpOnly browser nonce binds the one-use state to its initiating browser.
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hash=async text=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('');
export const OAUTH_COOKIE='__Host-sir-drive-oauth';
export const oauthCookie=(value='',maxAge=0)=>`${OAUTH_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
export function browserNonce(request){
  return (request.headers.get('Cookie')||'').split(';').map(p=>p.trim()).find(p=>p.startsWith(OAUTH_COOKIE+'='))?.slice(OAUTH_COOKIE.length+1)||'';
}
export async function makeState(env,userId){
  const state=b64u(crypto.getRandomValues(new Uint8Array(32)));
  const browser=b64u(crypto.getRandomValues(new Uint8Array(32)));
  await saveOAuthState(env,await hash(state),{kind:'drive_oauth',uid:userId,browser_hash:await hash(browser),expires_at:new Date(Date.now()+600000).toISOString()});
  return {state,browser};
}
export async function checkState(env,state,browser){
  if(!/^[A-Za-z0-9_-]{43}$/.test(state||'')||!/^[A-Za-z0-9_-]{43}$/.test(browser||''))return null;
  const row=await consumeOAuthState(env,await hash(state),await hash(browser));
  return row&&typeof row.uid==='string'&&Date.parse(row.expires_at)>Date.now()?row.uid:null;
}

export function authUrl(env, site, state) {
  const p = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(site), response_type: 'code',
    scope: SCOPE, access_type: 'offline', prompt: 'consent', state,
  });
  return `${AUTH_URL}?${p}`;
}

const form = (o) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o) });

export async function exchangeCode(env, site, code) {
  const r = await fetch(TOKEN_URL, form({
    code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: redirectUri(site), grant_type: 'authorization_code',
  }));
  return r.json().catch(() => ({}));
}

// A short-lived access token, renewed from the saved refresh token
export async function accessToken(env) {
  if (cache.token && Date.now() < cache.exp) return cache.token;
  const row = await getConnection(env);
  if (!row?.refresh_token) throw new DriveError('not_connected', 'Google Drive is not connected.');
  const r = await fetch(TOKEN_URL, form({
    client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    refresh_token: row.refresh_token, grant_type: 'refresh_token',
  }));
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) {
    if (j.error === 'invalid_grant') throw new DriveError('reconnect', 'Google Drive access expired. The owner must reconnect it in the portal.');
    throw new DriveError('google_error', j.error_description || j.error || 'Could not reach Google.');
  }
  cache = { token: j.access_token, exp: Date.now() + (Number(j.expires_in || 3600) - 120) * 1000 };
  return cache.token;
}

const bearer = (token, extra = {}) => ({ Authorization: `Bearer ${token}`, ...extra });

// ---------- folder ----------
export async function folderUsable(token, id) {
  if (!id) return false;
  const r = await fetch(`${DRIVE}/files/${id}?fields=id,trashed,mimeType`, { headers: bearer(token) });
  if (!r.ok) return false;
  const j = await r.json().catch(() => ({}));
  return j.id===id&&!j.trashed&&j.mimeType==='application/vnd.google-apps.folder';
}
export async function createFolder(token) {
  const r = await fetch(`${DRIVE}/files?fields=id`, {
    method: 'POST', headers: bearer(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ name: `${STORE_NAME} shop photos`, mimeType: 'application/vnd.google-apps.folder' }),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.id) throw new DriveError('google_error', j.error?.message || 'Could not create the photo folder in Google Drive.');
  return j.id;
}

// ---------- photos ----------
export const sniffImage = (b) => {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 24 && [137,80,78,71,13,10,26,10].every((n,i)=>b[i]===n)&&String.fromCharCode(...b.slice(12,16))==='IHDR') return 'image/png';
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
};
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

// Saves the bytes in the shop folder and returns the Drive file id
export async function uploadImage(env, bytes, mimeType, retried = false) {
  const row = await getConnection(env);
  if (!row?.refresh_token || !row?.folder_id) throw new DriveError('not_connected', 'Google Drive is not connected.');
  const token = await accessToken(env);
  const boundary = `sir${crypto.randomUUID().replace(/-/g, '')}`;
  const name = `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${EXT[mimeType] || 'jpg'}`;
  const body = concat(
    enc.encode(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [row.folder_id] })}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`),
    bytes,
    enc.encode(`\r\n--${boundary}--`),
  );
  const r = await fetch(`${UPLOAD}?uploadType=multipart&fields=id`, {
    method: 'POST', headers: bearer(token, { 'Content-Type': `multipart/related; boundary=${boundary}` }), body,
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !retried) { resetCache(); return uploadImage(env, bytes, mimeType, true); }
  if (!r.ok || !j.id) {
    if (r.status === 404) throw new DriveError('reconnect', 'The photo folder is missing in Google Drive. The owner must reconnect it in the portal.');
    throw new DriveError('google_error', j.error?.message || `Google Drive error ${r.status}.`);
  }
  // Public product photos may also be viewed directly through Google's image host.
  await fetch(`${DRIVE}/files/${j.id}/permissions`, {
    method: 'POST', headers: bearer(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ role: 'reader', type: 'anyone' }),
  }).catch(() => {});
  return j.id;
}

export async function deleteFile(env, id) {
  const photo=await shopPhoto(env,id);
  if(!photo)return false;
  const r = await fetch(`${DRIVE}/files/${id}`, { method: 'DELETE', headers: bearer(photo.token),signal:AbortSignal.timeout(10000) });
  return r.ok || r.status === 404;
}

// Metadata is checked before either reading or deleting a file. Folders and files
// outside the connected shop folder are never accessed through the photo routes.
export async function shopPhoto(env,id){
  if(!PHOTO_ID.test(id))return null;
  const connection=await getConnection(env);
  if(!connection?.folder_id||id===connection.folder_id)return null;
  const token=await accessToken(env);
  const response=await fetch(`${DRIVE}/files/${id}?fields=id,mimeType,parents,trashed,size`,{headers:bearer(token),signal:AbortSignal.timeout(10000)});
  if(!response.ok)return null;
  const photo=await response.json();
  if(photo.id!==id||photo.trashed||!photo.parents?.includes(connection.folder_id)||!Object.hasOwn(EXT,photo.mimeType)||!(Number(photo.size)>0&&Number(photo.size)<=MAX_BYTES))return null;
  return {token,mimeType:photo.mimeType};
}

// Draft product-photo previews also work, but all reads require verified shop
// folder membership. Arbitrary public Google files are never proxied.
export async function fetchPhoto(env, id, verifiedPhoto) {
  if(!PHOTO_ID.test(id))return null;
  const photo=verifiedPhoto||await shopPhoto(env,id);
  if(!photo)return null;
  const response=await fetch(`${DRIVE}/files/${id}?alt=media`,{headers:bearer(photo.token),signal:AbortSignal.timeout(10000)});
  if(response.ok&&response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()===photo.mimeType)return response;
  await response.body?.cancel();
  return null;
}
