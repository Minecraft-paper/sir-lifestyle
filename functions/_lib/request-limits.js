import {json} from './config.js';

export const WINDOW_SECONDS=60;
const limits={photos:60,google:20,pay:10,catalogue:30};
export function requestPolicy(request){
  const path=new URL(request.url).pathname;
  const group=path.match(/^\/api\/(photos|google|pay|catalogue)(?:\/|$)/)?.[1];
  if(!group||path==='/api/pay/methods'||(request.method==='GET'&&group==='catalogue'))return null;
  return {group,limit:request.method==='GET'?Math.max(limits[group],60):limits[group]};
}
export function rejectCrossOrigin(request){
  if(['GET','HEAD'].includes(request.method)||new URL(request.url).pathname.startsWith('/api/pay/callback/'))return null;
  const origin=request.headers.get('Origin');
  if((origin&&origin!==new URL(request.url).origin)||request.headers.get('Sec-Fetch-Site')==='cross-site')return json({error:'This request must come from the shop.'},403);
  return null;
}
export async function rateLimit(request,env,{now=Date.now()}={}){
  const policy=requestPolicy(request);
  if(!policy)return null;
  if(!env.CATALOGUE_STATE)return json({error:'This service is temporarily unavailable.'},503);
  const bucket=Math.floor(now/1000/WINDOW_SECONDS);
  // Cloudflare supplies the client IP. Store only a one-minute, purpose-scoped hash.
  const ip=request.headers.get('CF-Connecting-IP')||'unknown';
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`${bucket}:${policy.group}:${ip}`));
  const key=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  const sql=`INSERT INTO request_limits (key,window,hits) VALUES (?1,?2,1)
    ON CONFLICT(key) DO UPDATE SET hits=hits+1 WHERE hits<?3 RETURNING hits`;
  const hit=await env.CATALOGUE_STATE.prepare(sql).bind(key,bucket,policy.limit).first();
  if(!hit){
    const response=json({error:'Too many requests. Please wait a minute and try again.'},429);
    response.headers.set('Retry-After',String(WINDOW_SECONDS-Math.floor(now/1000)%WINDOW_SECONDS));
    return response;
  }
  // Cleanup is bounded by an index, and only the first hit per actor schedules it.
  if(hit.hits===1)await env.CATALOGUE_STATE.prepare('DELETE FROM request_limits WHERE window<?1').bind(bucket-2).run();
  return null;
}
