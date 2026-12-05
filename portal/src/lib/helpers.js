import { supabase } from '../supabaseClient';

export const isStaff = (role) => ['developer', 'owner', 'merchant', 'ta'].includes(role);

export const money = (n) => `৳${Number(n || 0).toLocaleString('en-US')}`;

// discount_price is an amount (৳) taken off price
export const unitPrice = (p) => Math.max(0, Number(p.price) - Number(p.discount_price || 0));

// shared Tailwind class string for inputs
export const inp = 'w-full border border-slate-300 p-2.5 rounded-lg text-sm bg-white';

// 017XXXXXXXX -> +88017XXXXXXXX
export const toE164 = (v) => {
  const d = v.replace(/[\s-]/g, '');
  if (d.startsWith('+')) return d;
  if (d.startsWith('880')) return `+${d}`;
  if (d.startsWith('0')) return `+88${d}`;
  return `+880${d}`;
};

// ---------- product photos (Supabase Storage bucket: product-images) ----------
const BUCKET = 'product-images';
const MARKER = `/storage/v1/object/public/${BUCKET}/`;

// Preserve transparency and shrink phone photos before uploading WebP.
export const compressImage = async (file, maxSize = 1200, quality = 0.82) => {
  let bmp;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error('Could not read that image. Please use a JPG, PNG or WebP.');
  }
  const scale = Math.min(1, maxSize / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b?.type === 'image/webp' ? resolve(b) : reject(new Error('Could not create a WebP image. Please update your browser.'))), 'image/webp', quality));
};

// Headers that prove who is calling (our server checks the role)
export const authHeaders = async () => {
  const { data } = await supabase.auth.getSession();
  return data?.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
};

// Tries the shop's Google Drive first. Returns the photo address, or null when Drive is not available
// (not connected / server not deployed), so the caller can use the backup storage instead.
const saveInDrive = async (blob) => {
  let r;
  try {
    r = await fetch('/api/photos/upload', { method: 'POST', headers: { ...(await authHeaders()), 'Content-Type': blob.type }, body: blob });
  } catch { return null; }
  if (r.status === 409 || r.status === 404) return null;
  const j = await r.json().catch(() => ({}));
  if (r.status === 500 && j.error === 'Server is not configured yet.') return null;
  if (!r.ok) throw new Error(j.message || j.error || 'Photo upload failed.');
  return j.url;
};

// Is Google Drive set up / connected? (null if the server cannot say)
export const driveStatus = async () => {
  try {
    const r = await fetch('/api/google/status', { headers: await authHeaders() });
    return r.ok ? await r.json() : null;
  } catch { return null; }
};

// Saves the photo (Google Drive first, backup storage if Drive is not connected) and returns its address
export const uploadProductImage = async (file) => {
  if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.');
  if(file.size>5*1024*1024)throw new Error('Please choose an image smaller than 5 MB.');
  const blob = await compressImage(file);
  const drive = await saveInDrive(blob);
  if (drive) return drive;
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.webp`;
  const { error } = await supabase.storage.from(BUCKET).upload(name, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from(BUCKET).getPublicUrl(name).data.publicUrl;
};

// Deletes a previously uploaded photo (ignores links that are not ours)
export const removeStoredImage = async (url) => {
  if (url && url.startsWith('/img/')) {            // a Google Drive photo
    try {
      await fetch('/api/photos/delete', { method: 'POST', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
    } catch { /* ignore */ }
    return;
  }
  if (!url || !url.includes(MARKER)) return;
  const path = decodeURIComponent(url.split(MARKER)[1].split('?')[0]);
  await supabase.storage.from(BUCKET).remove([path]);
};
