import policy from '../../dist/security-policy.js';

export async function onRequest(context) {
  const response = await context.next();
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(policy)) {
    // Multiple CSP policies intersect, preserving the image route's sandbox.
    if (name === 'Content-Security-Policy' && headers.has(name)) headers.append(name, value);
    else headers.set(name, value);
  }
  return new Response(response.body, {status:response.status, statusText:response.statusText, headers});
}
