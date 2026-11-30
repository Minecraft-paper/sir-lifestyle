import config from '../dist/public-config.json' with {type:'json'};
import {securityHeaders} from '../dist/security-headers.js';

export async function onRequest(context) {
  const response = await context.next();
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(securityHeaders(config.supabaseUrl))) {
    // Multiple CSP policies intersect, preserving the image route's sandbox.
    if (name === 'Content-Security-Policy' && headers.has(name)) headers.append(name, value);
    else headers.set(name, value);
  }
  return new Response(response.body, {status:response.status, statusText:response.statusText, headers});
}
