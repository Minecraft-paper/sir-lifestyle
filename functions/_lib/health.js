import {json} from './config.js';

export function healthHandler(config){
  return async function({request,env,waitUntil}){
    const key=new Request(new URL('/api/health',request.url));
    const cache=typeof caches==='undefined'?null:caches.default;
    const cached=await cache?.match(key);
    if(cached)return cached;
    try{
      if(!env.CATALOGUE_STATE)throw new Error('Unavailable');
      const [database,response]=await Promise.all([
        env.CATALOGUE_STATE.prepare('SELECT 1 AS healthy').first(),
        fetch(config.supabaseUrl+'/rest/v1/products?select=id&limit=1',{method:'HEAD',headers:{apikey:config.supabaseAnonKey},signal:AbortSignal.timeout(5000)}),
      ]);
      if(database?.healthy!==1||!response.ok)throw new Error('Unavailable');
      const result=json({status:'ok'});
      result.headers.set('Cache-Control','public, max-age=0, s-maxage=30');
      if(cache&&waitUntil)waitUntil(cache.put(key,result.clone()));
      return result;
    }catch{return json({status:'unavailable'},503);}
  };
}
