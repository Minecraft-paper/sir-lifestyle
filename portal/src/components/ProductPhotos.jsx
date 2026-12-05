import React,{useEffect,useRef,useState} from 'react';
import {ImagePlus,Trash2,Check} from 'lucide-react';
import {safeImage} from '../../../dist/catalogue-data.js';
import {MAX_PRODUCT_PHOTOS} from '../../../dist/product-photos.js';
function Photo({item,testMode}){
  const [preview,setPreview]=useState('');
  useEffect(()=>{if(!item.file)return;const url=URL.createObjectURL(item.file);setPreview(url);return()=>URL.revokeObjectURL(url);},[item.file]);
  const src=item.file?preview:testMode&&item.url?.startsWith('data:image/webp;')?item.url:safeImage(item.url);
  return src?<img src={src} alt="" className="h-full w-full object-contain"/>:null;
}
export default function ProductPhotos({value,onChange,busy=false,notify,testMode=false}){
  const input=useRef();
  function add(files){
    const chosen=Array.from(files||[]);if(!chosen.length)return;
    if(chosen.length+value.items.length>MAX_PRODUCT_PHOTOS)return notify('A product can have up to '+MAX_PRODUCT_PHOTOS+' photos.','error');
    if(chosen.some(file=>!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024))return notify('Use JPG, PNG or WebP images, each under 5 MB.','error');
    const items=chosen.map(file=>({key:crypto.randomUUID(),file}));
    onChange({items:[...value.items,...items],cover:value.cover||items[0].key});
  }
  function remove(key){const items=value.items.filter(item=>item.key!==key);onChange({items,cover:value.cover===key?items[0]?.key||'':value.cover});}
  return <div>
    <p className="mb-3 text-sm text-muted">{value.items.length?'Select a photo to use as the cover.':'Add photos, then choose the cover shown on the shop.'}</p>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {value.items.map((item,index)=><div key={item.key} className="min-w-0">
        <button type="button" disabled={busy} onClick={()=>onChange({...value,cover:item.key})} aria-label={'Use photo '+(index+1)+' as cover'} aria-pressed={value.cover===item.key} className={'relative grid aspect-square w-full place-items-center overflow-hidden rounded-lg border-2 bg-ivory p-2 '+(value.cover===item.key?'border-gold':'border-line')}>
          <Photo item={item} testMode={testMode}/>
          {value.cover===item.key&&<span className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded bg-ink/90 px-1 py-1 text-xs text-ivory"><Check className="h-3 w-3"/>Cover</span>}
        </button>
        <button type="button" disabled={busy} onClick={()=>remove(item.key)} aria-label={'Remove photo '+(index+1)} className="flex min-h-[44px] w-full items-center justify-center gap-1 text-xs text-muted"><Trash2 className="h-3.5 w-3.5"/>Remove</button>
      </div>)}
    </div>
    <button type="button" disabled={busy||value.items.length>=MAX_PRODUCT_PHOTOS} onClick={()=>input.current.click()} className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-ivory px-3 py-2 text-sm font-medium text-ink disabled:opacity-50"><ImagePlus className="h-4 w-4"/>{value.items.length?'Add more photos':'Choose photos'}</button>
    <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Upload product photos" className="sr-only" disabled={busy} onChange={event=>{add(event.target.files);event.target.value='';}}/>
    <p className="mt-2 text-xs leading-relaxed text-muted">{value.items.length}/{MAX_PRODUCT_PHOTOS} photos. JPG, PNG or WebP, up to 5 MB each.</p>
  </div>;
}
