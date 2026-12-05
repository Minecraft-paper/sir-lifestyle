import { supabase } from '../supabaseClient';
import { authHeaders, driveStatus, removeStoredImage, uploadProductImage } from './helpers';
import {readPages,fetchWithTimeout} from '../../../dist/requests.js';

async function collection(table){
  try{
    const data=await readPages(async(offset,size)=>{
      const result=await supabase.from(table).select('*').order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+size-1);
      if(result.error)throw result.error;
      return result.data;
    });
    return {data,error:null};
  }catch{return {data:null,error:{message:'Could not load the current '+table+'. Please try again.'}};}
}

export const merchantData = {
  products: () => collection('products'),
  orders: () => collection('orders'),
  categories: () => supabase.from('categories').select('name,cover_image,home_position').order('name'),
  setHomeCategories: (names) => supabase.rpc('set_home_categories',{p_names:names}),
  updateCategoryCover: (name, cover_image) => supabase.from('categories').update({cover_image}).eq('name',name).select('name,cover_image').single(),
  insertCategories: (rows) => supabase.from('categories').insert(rows),
  deleteCategory: (name) => supabase.rpc('delete_category', { p_name: name }),
  insertProducts: (rows) => supabase.from('products').insert(rows),
  async markCatalogueManaged(){
    const response=await fetchWithTimeout('/api/catalogue/state',{method:'POST',headers:await authHeaders()});
    if(!response.ok)throw new Error('Products were imported, but catalogue settings could not be saved. Retry the import before deleting listings.');
  },
  updateProduct: (id, changes) => supabase.from('products').update(changes).eq('id', id).select('id').single(),
  deleteProduct: (id) => supabase.from('products').delete().eq('id', id),
  updateOrder: (id, changes) => supabase.from('orders').update(changes).eq('id', id),
  team: () => supabase.from('profiles').select('*').in('role', ['developer', 'owner', 'merchant', 'ta']),
  findUser: (email) => supabase.from('profiles').select('id, role').eq('email', email).maybeSingle(),
  updateRole: (id, role) => supabase.from('profiles').update({ role }).eq('id', id),
  purgeClosedOrders: () => supabase.rpc('purge_closed_orders'),
  driveStatus,
  uploadProductImage,
  removeStoredImage,
};
