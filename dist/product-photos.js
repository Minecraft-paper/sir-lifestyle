export const MAX_PRODUCT_PHOTOS=12;
export function productPhotos(product){
  return [...new Set([product?.image,...(Array.isArray(product?.images)?product.images:[])].filter(src=>typeof src==='string'&&src.trim()))].slice(0,MAX_PRODUCT_PHOTOS);
}
export function photoDraft(product){
  const items=productPhotos(product).map(url=>({key:url,url}));
  return {items,cover:items[0]?.key||''};
}
export async function uploadPhotoDraft(draft,upload,remove){
  if(!draft.items.length||draft.items.length>MAX_PRODUCT_PHOTOS)throw new Error('Choose between 1 and '+MAX_PRODUCT_PHOTOS+' photos.');
  if(!draft.items.some(item=>item.key===draft.cover))throw new Error('Choose a cover photo.');
  const uploaded=[],images=[];let image;
  try{
    for(const item of draft.items){
      const url=item.file?await upload(item.file):item.url;
      if(typeof url!=='string'||!url)throw new Error('A photo could not be saved.');
      if(item.file)uploaded.push(url);
      images.push(url);if(item.key===draft.cover)image=url;
    }
    return {image,images:[...new Set(images)],uploaded};
  }catch(error){await Promise.allSettled(uploaded.map(url=>remove(url)));throw error;}
}

// A network failure can follow a committed update; do not delete photos it may reference.
export async function discardRejectedUploads(error,uploaded,remove){
  if(/^(?:[0-9A-Z]{5}|PGRST[0-9]+)$/.test(error?.code||''))await Promise.allSettled(uploaded.map(url=>remove(url)));
}
