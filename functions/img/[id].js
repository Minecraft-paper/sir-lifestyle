import { fetchPhoto, PHOTO_ID } from '../_lib/google.js';

// Shows a shop photo: /img/<Drive file id>. Photos never change, so they are cached for a year.
export async function onRequestGet({ request, env, params, waitUntil }) {
  if (!PHOTO_ID.test(params.id)) return new Response('Not found', { status: 404 });

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const hit = cache ? await cache.match(request) : null;
  if (hit) return hit;

  const upstream = await fetchPhoto(env, params.id);
  const type = upstream?.headers.get('content-type') || '';
  if (!upstream || !type.startsWith('image/')) return new Response('Not found', { status: 404 });

  const res = new Response(upstream.body, {
    headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
  if (cache && waitUntil) waitUntil(cache.put(request, res.clone()));
  return res;
}
