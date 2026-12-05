import React,{useState} from 'react';
import listings from '../instagram-products.json';
import {safeImage,imageSrcSet} from '../../../dist/catalogue-data.js';
export default function InstagramImport({products,reloadProducts,notify,merchantData}){
  const [busy,setBusy]=useState(false),[open,setOpen]=useState(false);
  const imported=new Set(products.flatMap(p=>[...String(p.description||'').matchAll(/Instagram: https:\/\/www\.instagram\.com\/sirlifestyle\.bd\/p\/([^/]+)\//g)].map(m=>m[1])));
  const pending=listings.filter(p=>!imported.has(p.instagramCode));
  async function importListings(){
    setBusy(true);
    try{
      const {data:existing,error:readError}=await merchantData.products();if(readError)throw readError;
      const fresh=listings.filter(p=>!existing.some(e=>String(e.description||'').includes('Instagram: '+p.sourceUrl)));
      const {data:cats,error:catReadError}=await merchantData.categories();if(catReadError)throw catReadError;
      const names=[...new Set(listings.map(p=>p.category))].filter(n=>!cats.some(c=>c.name.toLowerCase()===n.toLowerCase()));
      if(names.length){const {error}=await merchantData.insertCategories(names.map(name=>({name})));if(error&&error.code!=='23505')throw error;}
      if(fresh.length){const {error}=await merchantData.insertProducts(fresh.map(p=>({title:p.name,category:p.category,price:0,discount_price:0,stock:0,image:p.image,description:p.description+'\n\n'+p.features.join('\n')+'\n\nInstagram: '+p.sourceUrl,is_best_seller:false})));if(error)throw error;}
      await merchantData.markCatalogueManaged();
      await reloadProducts();notify(fresh.length?`${fresh.length} Instagram listings imported. Set confirmed prices and stock in Products.`:'All Instagram listings are already imported.');
    }catch(e){notify(e.message||'Could not import the listings.','error');}finally{setBusy(false);}
  }
  return <section className="mx-auto max-w-shop px-4 pt-7 sm:px-6 lg:px-8"><div className="panel p-5"><button className="flex w-full items-center justify-between gap-4 text-left" onClick={()=>setOpen(!open)} aria-expanded={open}><span><strong>Instagram collection</strong><span className="mt-1 block text-sm text-muted">{listings.length} listings · {imported.size} in your inventory</span></span><span>{open?'−':'+'}</span></button>{open&&<div className="mt-5"><p className="max-w-3xl text-sm text-muted">The Instagram listings are visible in the shop. Import them here to manage their titles, categories, photos, prices and stock. Prices are on request until you enter a confirmed price. Stock starts at 0 because the posts do not give quantities.</p><button className="btn-dark mt-4" disabled={busy} onClick={importListings}>{busy?'Importing…':pending.length?`Import ${pending.length} listings & categories`:'Confirm catalogue settings'}</button><div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{listings.map(p=><a key={p.id} href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl border border-line p-2 text-sm"><img className="h-14 w-14 rounded-lg object-contain bg-ink" src={safeImage(p.image)} srcSet={imageSrcSet(p.image)||undefined} sizes="56px" alt=""/><span>{p.name}<small className="block text-muted">{p.category} · {imported.has(p.instagramCode)?'Imported':'Ask for price'}</small></span></a>)}</div></div>}</div></section>;
}
