import { fetchPhoto,shopPhoto,PHOTO_ID,MAX_BYTES,sniffImage } from '../_lib/google.js';
import {readLimitedBody} from '../_lib/body.js';

// Only shop-folder product photos are served, with verified raster bytes.
export async function onRequestGet(context) {
  const {request,env,params}=context;
  const missing=()=>new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
  if (!PHOTO_ID.test(params.id)) return new Response('Not found', { status: 404 });
  try{
  const photo=await shopPhoto(env,params.id);
  if(!photo)return missing();
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheUrl=new URL(request.url);cacheUrl.searchParams.set('photo-security','2');
  const cacheKey=new Request(cacheUrl.toString());
  const hit = cache ? await cache.match(cacheKey) : null;
  if (hit) return hit;

  const upstream = await fetchPhoto(env, params.id,photo);
  const type = upstream?.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (!upstream || !['image/jpeg','image/png','image/webp'].includes(type)){await upstream?.body?.cancel();return missing();}
  const bytes=await readLimitedBody(upstream,MAX_BYTES);
  if(sniffImage(bytes)!==type)return missing();

  const res = new Response(bytes, {
    headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff','Content-Security-Policy':"sandbox; default-src 'none'; frame-ancestors 'none'" },
  });
  if (cache && context.waitUntil) context.waitUntil(cache.put(cacheKey, res.clone()));
  return res;
  }catch{return missing();}
}
