import {onRequest as addHeaders} from './security.js';
import {json} from './config.js';
import {rateLimit,rejectCrossOrigin} from './request-limits.js';

export async function apiSecurity(context,{timeoutMs=20000,log=console.error}={}){
  const requestId=crypto.randomUUID();
  const segment=new URL(context.request.url).pathname.split('/')[2];
  const area=['photos','google','pay','catalogue','health'].includes(segment)?segment:'unknown';
  const record=status=>log(JSON.stringify({event:'api_failure',request_id:requestId,area,status}));
  let timer;
  try{
    const response=await Promise.race([
      (async()=>rejectCrossOrigin(context.request)||await rateLimit(context.request,context.env)||await context.next())(),
      new Promise(resolve=>{timer=setTimeout(()=>resolve(json({error:'The request timed out. Please try again.',requestId},504)),timeoutMs);}),
    ]);
    if(response.status>=500)record(response.status);
    const headers=new Headers(response.headers);headers.set('X-Request-ID',requestId);headers.set('Cache-Control','no-store');
    return addHeaders({...context,next:async()=>new Response(response.body,{status:response.status,statusText:response.statusText,headers})});
  }catch{
    record(500);
    const response=json({error:'This service is temporarily unavailable. Please try again.',requestId},503);
    response.headers.set('X-Request-ID',requestId);
    return addHeaders({...context,next:async()=>response});
  }finally{clearTimeout(timer);}
}
