import {json} from './config.js';

const readManaged=db=>db.prepare('SELECT managed FROM catalogue_state WHERE id = 1').first();
const markManaged=db=>db.prepare('UPDATE catalogue_state SET managed = 1 WHERE id = 1').run();
const importedDescription=/Instagram: https:\/\/www\.instagram\.com\/sirlifestyle\.bd\/p\/[A-Za-z0-9_-]+\//;

export function catalogueStateHandlers(config,fetcher=fetch){
  const headers=token=>({apikey:config.supabaseAnonKey,...(token?{Authorization:'Bearer '+token}:{})});
  const databaseUrl=config.supabaseUrl.replace(/\/+$/,'');
  async function get({env}){
    if(!env.CATALOGUE_STATE)return json({error:'Catalogue state unavailable.'},503);
    try{
      if((await readManaged(env.CATALOGUE_STATE))?.managed===1)return json({managed:true});
      // Recognize earlier imports too, without writing to the existing shop database.
      const params=new URLSearchParams({select:'description',description:'like.*Instagram: https://www.instagram.com/sirlifestyle.bd/p/*',limit:'1'});
      const response=await fetcher(databaseUrl+'/rest/v1/products?'+params,{headers:headers(),signal:AbortSignal.timeout(5000)});
      if(!response.ok)return json({error:'Catalogue state unavailable.'},503);
      const rows=await response.json();
      if(!Array.isArray(rows))return json({error:'Catalogue state unavailable.'},503);
      const managed=rows.some(row=>importedDescription.test(String(row.description||'')));
      if(managed)await markManaged(env.CATALOGUE_STATE);
      return json({managed});
    }catch{return json({error:'Catalogue state unavailable.'},503);}
  }
  async function post({request,env}){
    if(!env.CATALOGUE_STATE)return json({error:'Catalogue state unavailable.'},503);
    const origin=request.headers.get('Origin');
    if(origin&&origin!==new URL(request.url).origin)return json({error:'Invalid origin.'},403);
    const match=request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i);
    if(!match)return json({error:'Staff sign-in required.'},401);
    try{
      const auth=await fetcher(databaseUrl+'/auth/v1/user',{headers:headers(match[1]),signal:AbortSignal.timeout(5000)});
      if(!auth.ok)return json({error:'Staff sign-in required.'},401);
      const user=await auth.json();
      if(typeof user.id!=='string'||!user.id)return json({error:'Staff sign-in required.'},401);
      const params=new URLSearchParams({id:'eq.'+user.id,select:'role'});
      const profile=await fetcher(databaseUrl+'/rest/v1/profiles?'+params,{headers:headers(match[1]),signal:AbortSignal.timeout(5000)});
      if(!profile.ok)return json({error:'Staff access required.'},403);
      const rows=await profile.json();
      if(!Array.isArray(rows)||!['developer','owner','merchant'].includes(rows[0]?.role))return json({error:'Staff access required.'},403);
      await markManaged(env.CATALOGUE_STATE);
      return json({managed:true});
    }catch{return json({error:'Could not save catalogue state. Please retry the import.'},503);}
  }
  return {get,post};
}
