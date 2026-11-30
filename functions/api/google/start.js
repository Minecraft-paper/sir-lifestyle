import { json, siteUrl } from '../../_lib/config.js';
import { staffOnly } from '../../_lib/auth.js';
import { googleConfigured, makeState, authUrl,oauthCookie } from '../../_lib/google.js';

// Owner clicks "Connect Google Drive": we answer with the Google permission page to open.
export async function onRequestPost({ request, env }) {
  const who = await staffOnly(env, request, { ownerOnly: true });
  if (who.error) return who.error;
  if (!googleConfigured(env)) return json({ error: 'Google is not set up yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Cloudflare first.' }, 400);
  try{
    const {state,browser}=await makeState(env,who.user.id);
    const response=json({url:authUrl(env,siteUrl(env,request),state)});
    response.headers.set('Set-Cookie',oauthCookie(browser,600));
    return response;
  }catch{return json({error:'Could not start the Google connection. Please try again.'},502);}
}
