import {productPhotos} from './product-photos.js';
import {fetchWithTimeout,readPages} from './requests.js';
import {imageAssets} from './image-assets.js';
const imageVariants=new Map(Object.values(imageAssets).map(image=>[image.src,image.srcset]));
// Background-polished originals only: staff replacement photos remain authoritative.
const polishedImages=Object.freeze({"/assets/products/DZiWzMVT1o-.jpg":"/assets/products/polished/DZiWzMVT1o-.webp","/assets/products/DZT5gVJTtD-.jpg":"/assets/products/polished/DZT5gVJTtD-.webp","/assets/products/DZT4Y-LE0Ka.jpg":"/assets/products/polished/DZT4Y-LE0Ka.webp","/assets/products/DZT3rYtE-wS.jpg":"/assets/products/polished/DZT3rYtE-wS.webp","/assets/products/DZT0bt0E-6P.jpg":"/assets/products/polished/DZT0bt0E-6P.webp","/assets/products/DZTzdd9E9up.jpg":"/assets/products/polished/DZTzdd9E9up.webp","/assets/products/DZRc14xzwI5.jpg":"/assets/products/polished/DZRc14xzwI5.webp","/assets/products/DZRbT-GzUm1.jpg":"/assets/products/polished/DZRbT-GzUm1.webp","/assets/products/DZO1zxJTYB1.jpg":"/assets/products/polished/DZO1zxJTYB1.webp","/assets/products/DZO0fQszMeU.jpg":"/assets/products/polished/DZO0fQszMeU.webp","/assets/products/DZN_wUPTx2C.jpg":"/assets/products/polished/DZN_wUPTx2C.webp","/assets/products/DZN_UYtTsVs.jpg":"/assets/products/polished/DZN_UYtTsVs.webp","/assets/products/DZN-xsFTWea.jpg":"/assets/products/polished/DZN-xsFTWea.webp","/assets/products/DZT-bTDT6Sx.jpg":"/assets/products/polished/DZT-bTDT6Sx.webp","/assets/products/DZT-RCUT1B0.jpg":"/assets/products/polished/DZT-RCUT1B0.webp","/assets/products/DZOAUH5TCEC.jpg":"/assets/products/polished/DZOAUH5TCEC.webp"});
export const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const sourceCode=p=>String(p.description||'').match(/Instagram: https:\/\/www\.instagram\.com\/sirlifestyle\.bd\/p\/([A-Za-z0-9_-]+)\//)?.[1];
export function normalizeProduct(p){
  const code=sourceCode(p),price=Math.max(0,Math.round((Number(p.price||0)-Number(p.discount_price||0))*100)/100),priceOnRequest=price<=0;
  return {id:code?'ig-'+code:'db-'+p.id,databaseId:p.id,instagramCode:code,name:p.title,category:p.category||'Other',price:priceOnRequest?null:price,stock:Number(p.stock||0),finish:code?'From our Instagram collection':'SIR Lifestyle collection',swatch:'#c9a55c',bg:'#15120e',image:p.image||'/assets/sir-mark.webp',images:productPhotos(p),imageFit:'contain',description:String(p.description||'').split('\n\nInstagram: ')[0],features:[],sourceUrl:code?'https://www.instagram.com/sirlifestyle.bd/p/'+code+'/':null,source:'Sir Fashion',priceOnRequest,discount:Number(p.discount_price)>0&&!priceOnRequest?Number(p.discount_price):0,originalPrice:Number(p.discount_price)>0&&!priceOnRequest?Number(p.price):null,bestSeller:!!p.is_best_seller,createdAt:p.created_at||null};
}
export function mergeCatalogue(instagram,live,{managed=live.some(sourceCode)}={}){
  const originals=new Map(instagram.map(p=>[p.id,p]));
  const map=managed?new Map():new Map(originals);
  for(const row of live){const p=normalizeProduct(row),base=originals.get(p.id);map.set(p.id,{...base,...p,features:base?.features||[]});}
  return [...map.values()];
}
export function safeImage(src){if(typeof src!=='string')return '/assets/sir-mark.webp';if(Object.hasOwn(polishedImages,src))src=polishedImages[src];if(src==='/assets/products/brown-dial-watch.png')src='/assets/products/brown-dial-watch.webp';if(src==='/img/1daAWKC9o3YQEuNsHAl9KktTeM8e_yKSu')src='/assets/products/sir-fashion-4.jpg';if(Object.hasOwn(imageAssets,src))return imageAssets[src].src;if(src.startsWith('/')&&!src.startsWith('//'))return src;try{const url=new URL(src);if(url.protocol==='https:')return url.href;}catch{}return '/assets/sir-mark.webp';}
export const imageSrcSet=src=>imageVariants.get(safeImage(src))||'';
export const imageAttrs=(src,sizes)=>imageSrcSet(src)?` srcset="${escapeHtml(imageSrcSet(src))}" sizes="${escapeHtml(sizes)}" decoding="async"`:'';
let recent;
export function loadCatalogue(){
  if(recent)return recent;
  const list=recent=fetchCatalogue();
  const release=()=>{if(recent===list)recent=null;};
  list.then(release,release);
  return list;
}
export const categoryKey=name=>typeof name==='string'?name.trim().toLowerCase():'';
export function inventoryCategories(products,names=[]){
  const categories=new Map();
  for(const name of [...products.map(p=>p.category),...names]){
    const key=categoryKey(name);
    if(key&&!categories.has(key))categories.set(key,name.trim());
  }
  return [...categories.values()];
}
export function homepageCategoryNames(products,rows){
  const positions=new Map(rows.map(row=>[categoryKey(row.name),row.homePosition]));
  return inventoryCategories(products,rows.map(row=>row.name))
    .sort((a,b)=>(positions.get(categoryKey(a))||99)-(positions.get(categoryKey(b))||99));
}
// One settings request per page load, shared by the catalogue and category loaders; a failure is retried next time.
let configPromise;
export const publicConfig=()=>configPromise??=fetchWithTimeout('/public-config.json').then(async r=>{if(!r.ok)throw new Error('Catalogue configuration unavailable');return r.json();}).catch(error=>{configPromise=undefined;throw error;});
export async function loadCategoryDetails(){
  const config=await publicConfig();
  const response=await fetch(config.supabaseUrl+'/rest/v1/categories?select=name,cover_image,home_position&order=name.asc',{cache:'no-store',headers:{apikey:config.supabaseAnonKey},signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw new Error('Inventory categories unavailable');
  const rows=await response.json();
  if(!Array.isArray(rows))throw new Error('Invalid inventory categories');
  return rows.filter(row=>categoryKey(row?.name)).map(row=>{
    const cover=row.cover_image?safeImage(row.cover_image):null;
    return {name:row.name.trim(),coverImage:cover==='/assets/sir-mark.webp'?null:cover,homePosition:Number.isInteger(row.home_position)&&row.home_position>=1&&row.home_position<=4?row.home_position:null};
  });
}
export const loadCategoryNames=async()=>(await loadCategoryDetails()).map(row=>row.name);
async function fetchCatalogue(){
  const stateRequest=fetch('/api/catalogue/state',{cache:'no-store',signal:AbortSignal.timeout(5000)}).then(async r=>{if(!r.ok)throw new Error('Catalogue state unavailable');return r.json();}).catch(()=>null);
  const [config,state]=await Promise.all([publicConfig(),stateRequest]);
  const live=await readPages(async(offset,limit)=>{
    const params=new URLSearchParams({select:'*',order:'created_at.desc,id.desc',limit:String(limit),offset:String(offset)});
    const response=await fetchWithTimeout(config.supabaseUrl+'/rest/v1/products?'+params,{cache:'no-store',headers:{apikey:config.supabaseAnonKey}},5000);
    if(!response.ok)throw new Error('Current inventory unavailable');
    return response.json();
  });
  // Saved exports cannot tell us what staff have deleted. Only an explicitly
  // unimported shop may use the initial collection; managed shops use live rows.
  const imported=live.some(sourceCode);
  const managed=state?.managed!==false||imported;
  let instagram=[];
  if(!managed||imported){
    try{
      const response=await fetchWithTimeout('/data/instagram-products.json');
      if(!response.ok)throw new Error('Could not load initial collection');
      instagram=await response.json();
    }catch(error){if(!managed)throw error;}
  }
  return mergeCatalogue(instagram,live,{managed});
}
