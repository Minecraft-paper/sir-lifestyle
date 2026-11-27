export const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const sourceCode=p=>String(p.description||'').match(/Instagram: https:\/\/www\.instagram\.com\/sirlifestyle\.bd\/p\/([A-Za-z0-9_-]+)\//)?.[1];
export function normalizeProduct(p){
  const code=sourceCode(p),price=Math.max(0,Number(p.price||0)-Number(p.discount_price||0));
  return {id:code?'ig-'+code:'db-'+p.id,databaseId:p.id,instagramCode:code,name:p.title,category:p.category||'Other',price:code&&Number(p.price)===0?null:price,stock:Number(p.stock||0),finish:code?'From our Instagram collection':'SIR Lifestyle collection',swatch:'#c9a55c',bg:'#15120e',image:p.image||'/assets/sir-mark.webp',imageFit:'contain',description:String(p.description||'').split('\n\nInstagram: ')[0],features:[],sourceUrl:code?'https://www.instagram.com/sirlifestyle.bd/p/'+code+'/':null,source:'Sir Fashion',priceOnRequest:!!code&&Number(p.price)===0,discount:Number(p.discount_price)>0&&!(code&&Number(p.price)===0)?Number(p.discount_price):0,originalPrice:Number(p.discount_price)>0&&!(code&&Number(p.price)===0)?Number(p.price):null,bestSeller:!!p.is_best_seller,createdAt:p.created_at||null};
}
export function mergeCatalogue(instagram,live,{managed=live.some(sourceCode)}={}){
  const originals=new Map(instagram.map(p=>[p.id,p]));
  const map=managed?new Map():new Map(originals);
  for(const row of live){const p=normalizeProduct(row),base=originals.get(p.id);map.set(p.id,{...base,...p,features:base?.features||[]});}
  return [...map.values()];
}
export function safeImage(src){if(src==='/img/1daAWKC9o3YQEuNsHAl9KktTeM8e_yKSu')return '/assets/products/sir-fashion-4.jpg';if(typeof src!=='string')return '/assets/sir-mark.webp';if(src.startsWith('/')&&!src.startsWith('//'))return src;try{const url=new URL(src);if(url.protocol==='https:')return url.href;}catch{}return '/assets/sir-mark.webp';}
let recent;
export function loadCatalogue(){
  if(recent&&Date.now()-recent.at<60000)return recent.list;
  const list=fetchCatalogue();recent={at:Date.now(),list};list.catch(()=>{recent=null;});return list;
}
async function fetchCatalogue(){
  const stateRequest=fetch('/api/catalogue/state',{cache:'no-store',signal:AbortSignal.timeout(5000)}).then(async r=>{if(!r.ok)throw new Error('Catalogue state unavailable');return r.json();}).catch(()=>null);
  const [[instagram,snapshot,config],state]=await Promise.all([Promise.all(['/data/instagram-products.json','/data/sir-fashion-products.json','/public-config.json'].map(async url=>{const r=await fetch(url);if(!r.ok)throw new Error('Could not load catalogue');return r.json();})),stateRequest]);
  let live=snapshot;
  try{const r=await fetch(config.supabaseUrl+'/rest/v1/products?select=*&order=created_at.desc',{headers:{apikey:config.supabaseAnonKey,Authorization:'Bearer '+config.supabaseAnonKey},signal:AbortSignal.timeout(5000)});if(!r.ok)throw new Error('Catalogue unavailable');const data=await r.json();if(!Array.isArray(data))throw new Error('Invalid catalogue');live=data;}catch{}
  const local=['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname);
  const managed=state ? state.managed===true||live.some(sourceCode) : local ? live.some(sourceCode) : true;
  return mergeCatalogue(instagram,live,{managed});
}
