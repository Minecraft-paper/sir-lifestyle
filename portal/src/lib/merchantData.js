import { supabase } from '../supabaseClient';
import { driveStatus, removeStoredImage, uploadProductImage } from './helpers';

export const merchantData = {
  products: () => supabase.from('products').select('*').order('created_at', { ascending: false }),
  orders: () => supabase.from('orders').select('*').order('created_at', { ascending: false }),
  categories: () => supabase.from('categories').select('name').order('name'),
  insertCategories: (rows) => supabase.from('categories').insert(rows),
  deleteCategory: (name) => supabase.rpc('delete_category', { p_name: name }),
  insertProducts: (rows) => supabase.from('products').insert(rows),
  updateProduct: (id, changes) => supabase.from('products').update(changes).eq('id', id),
  deleteProduct: (id) => supabase.from('products').delete().eq('id', id),
  updateOrder: (id, changes) => supabase.from('orders').update(changes).eq('id', id),
  team: () => supabase.from('profiles').select('*').in('role', ['owner', 'merchant']),
  findUser: (email) => supabase.from('profiles').select('id').eq('email', email).maybeSingle(),
  updateRole: (id, role) => supabase.from('profiles').update({ role }).eq('id', id),
  purgeClosedOrders: () => supabase.rpc('purge_closed_orders'),
  driveStatus,
  uploadProductImage,
  removeStoredImage,
};
