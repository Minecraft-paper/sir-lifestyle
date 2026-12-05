import ProductPhotos from '../components/ProductPhotos';
import {photoDraft,productPhotos,uploadPhotoDraft,discardRejectedUploads} from '../../../dist/product-photos.js';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {safeImage,imageSrcSet} from '../../../dist/catalogue-data.js';
import {
  Crown, AlertTriangle, Trash2, Star, Clock, LayoutDashboard, Receipt, Package, Tags, Settings, RefreshCw, Search,
  Plus, ImagePlus, HardDrive, Users, UserPlus, Code2, Store, Phone, ChevronRight, Banknote, PackageCheck, ShieldCheck, X, Check,
} from 'lucide-react';
import { money, authHeaders } from '../lib/helpers';
import { fmtDay, fmtDate, plural } from '../lib/ui';

const STATUSES = ['Order Placed', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];
const emptyProduct = { title: '', category: '', price: '', discount_price: '0', stock: '10', description: '', is_best_seller: false };

const STATUS_STYLE = {
  'Order Placed': 'bg-[#fbeedd] text-[#8a4f12]',
  Confirmed: 'bg-[#e6eef8] text-[#234a7a]',
  Shipped: 'bg-[#ece8f5] text-[#4a3d73]',
  Delivered: 'bg-[#e5f1e8] text-[#1f6b3a]',
  Cancelled: 'bg-[#f8e3df] text-[#9b2c1f]',
};

const TEAM_GROUPS = [
  ['owner', 'Owners', 'No owners yet.'],
  ['merchant', 'Merchants', 'No merchants yet. Add someone with the form.'],
  ['ta', 'TAs', 'No TAs yet. Only the owner can add them.'],
  ['developer', 'Developers', 'No developers.'],
];
const ROLE_LABEL = { developer: 'Developer', owner: 'Owner', merchant: 'Merchant', ta: 'TA' };

const ORDER_SORTS = {
  newest: ['Newest first', (a, b) => new Date(b.created_at) - new Date(a.created_at)],
  oldest: ['Oldest first', (a, b) => new Date(a.created_at) - new Date(b.created_at)],
  high: ['Highest total', (a, b) => Number(b.total || 0) - Number(a.total || 0)],
  low: ['Lowest total', (a, b) => Number(a.total || 0) - Number(b.total || 0)],
};
const PRODUCT_SORTS = {
  added: ['As added', null],
  name: ['Name A to Z', (a, b) => String(a.title || '').localeCompare(String(b.title || ''))],
  priceLow: ['Price, low to high', (a, b) => Number(a.price || 0) - Number(b.price || 0)],
  priceHigh: ['Price, high to low', (a, b) => Number(b.price || 0) - Number(a.price || 0)],
  stock: ['Lowest stock first', (a, b) => Number(a.stock || 0) - Number(b.stock || 0)],
};

export default function MerchantPortal({ profile, products, reloadProducts, notify, identity, go, merchantData, testMode = false }) {
  const [orders, setOrders] = useState([]);
  const [ordersReady,setOrdersReady]=useState(false);
  const [ordersError,setOrdersError]=useState(false);
  const [orderPage,setOrderPage]=useState(0);
  const [team, setTeam] = useState([]);
  const [staffEmail, setStaffEmail] = useState('');
  const [adding, setAdding] = useState(false);
  const [newRole, setNewRole] = useState('merchant');
  const [teamReady, setTeamReady] = useState(false);
  const [orderFilter, setOrderFilter] = useState('All');
  const [orderStatus, setOrderStatus] = useState('All');
  const [orderSort, setOrderSort] = useState('newest');
  const [productSort, setProductSort] = useState('added');
  const [productCategory, setProductCategory] = useState('All');

  // display only: which tab is open, search boxes, add form open
  const [tab, setTab] = useState('overview');
  const [orderSearch, setOrderSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // add-product form
  const [np, setNp] = useState(emptyProduct);
  const [photos,setPhotos]=useState({items:[],cover:''});
  const [galleryProduct,setGalleryProduct]=useState(null);
  const [galleryDraft,setGalleryDraft]=useState({items:[],cover:''});
  const photoSaving=useRef(false);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState(null);

  // categories
  const [catRows, setCatRows] = useState([]);
  const [categoryCovers,setCategoryCovers] = useState({});
  const [categoryUploading,setCategoryUploading] = useState(null);
  const [homeCategories,setHomeCategories] = useState([]);
  const [homeSaving,setHomeSaving] = useState(false);
  const [creatingCat, setCreatingCat] = useState(false);
  const [newCat, setNewCat] = useState('');

  // Google Drive photo storage
  const [drive, setDrive] = useState(null);
  const [migrating, setMigrating] = useState(false);

  const isDeveloper = profile.role === 'developer';
  // developers have every owner power as well
  const isOwner = profile.role === 'owner' || isDeveloper;
  const canManage = isOwner;
  // only the shop owner chooses developers and TAs; developers and owners both choose merchants
  const isShopOwner = profile.role === 'owner';
  // TAs view and handle orders only (the database enforces the same)
  const isTA = profile.role === 'ta';

  useEffect(() => {
    loadOrders();
    loadCategories();
    if (!isTA) loadDrive();
    loadTeam(); // every staff member can see the team; only owners and developers can change it
    const t = setInterval(loadOrders, 30000); // picks up new orders and payments automatically
    return () => clearInterval(t);
  }, [profile.role]);


  useEffect(()=>{if(galleryProduct){document.getElementById('gallery-title')?.focus({preventScroll:true});document.getElementById('gallery-title')?.closest('section')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}},[galleryProduct?.id]);

  async function loadOrders() {
    try{
      const {data,error}=await merchantData.orders();
      if(error)throw error;
      if(data)setOrders(data);
      setOrdersError(false);
    }catch{setOrdersError(true);}
    finally{setOrdersReady(true);}
  }
  useEffect(()=>setOrderPage(0),[orderFilter,orderSearch,orderStatus,orderSort]);
  async function loadTeam() {
    const { data } = await merchantData.team();
    if (data) setTeam(data);
    setTeamReady(true);
  }
  async function loadDrive() { setDrive(await merchantData.driveStatus()); }

  // Google sends the owner back to /merchant-portal?drive=connected|denied|error
  useEffect(() => {
    if (testMode) return;
    const d = new URLSearchParams(window.location.search).get('drive');
    if (!d) return;
    setTab('settings');
    if (d === 'connected') notify('Google Drive connected. New photos are now saved in your shop Drive.');
    else if (d === 'denied') notify('Google Drive was not connected because permission was not given.', 'error');
    else notify('Could not connect Google Drive. Please try again.', 'error');
    window.history.replaceState({}, '', '/merchant-portal');
    loadDrive();
  }, []);

  async function loadCategories() {
    const { data,error } = await merchantData.categories();
    if(error)return notify('Could not load category covers. Please refresh and try again.','error');
    if (data) {
      setCatRows(data.map((c) => c.name));
      setCategoryCovers(Object.fromEntries(data.map(c=>[c.name,c.cover_image||null])));
      setHomeCategories([...data].sort((a,b)=>(a.home_position||99)-(b.home_position||99)).slice(0,4).map(c=>c.name));
    }
  }

  async function saveHomeCategories(){
    if(homeSaving)return;
    if(homeCategories.length!==Math.min(4,catRows.length)||new Set(homeCategories).size!==homeCategories.length)
      return notify('Choose a different category for each homepage position.','error');
    setHomeSaving(true);
    try{
      const {error}=await merchantData.setHomeCategories(homeCategories);
      if(error)throw new Error(error.message);
      await loadCategories();
      notify('Homepage categories updated.');
    }catch(error){notify(error.message||'Could not save homepage categories. Please try again.','error');}
    finally{setHomeSaving(false);}
  }

  async function replaceCategoryCover(name,file) {
    if(!file||categoryUploading)return;
    setCategoryUploading(name);
    let uploaded;
    try {
      uploaded=await merchantData.uploadProductImage(file);
      const {error}=await merchantData.updateCategoryCover(name,uploaded);
      if(error)throw new Error(error.message);
      setCategoryCovers(current=>({...current,[name]:uploaded}));
      notify(`Cover for ${name} updated.`);
    } catch(error) {
      if(uploaded)try{await merchantData.removeStoredImage(uploaded);}catch{/* Preserve the save error. */}
      notify(error.message||'Could not save the category cover. Please try again.','error');
    } finally {setCategoryUploading(null);}
  }

  // every category from the table plus any already used by a product
  const categories = useMemo(
    () => [...new Set([...catRows, ...products.map((p) => p.category)].filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [catRows, products]
  );

  const connectDrive = async () => {
    const r = await fetch('/api/google/start', { method: 'POST', headers: await authHeaders() });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.url) return notify(j.error || 'Could not start the Google connection.', 'error');
    window.location.href = j.url;
  };

  // photos still in the backup storage (or old links) that are not in Google Drive yet
  const notInDrive = products.filter((p) => p.image && !p.image.startsWith('/img/'));
  const moveToDrive = async () => {
    if (!confirm(`Copy ${notInDrive.length} photo(s) into Google Drive?`)) return;
    setMigrating(true);
    let ok = 0;
    let failed = 0;
    for (const p of notInDrive) {
      try {
        const r = await fetch('/api/photos/import', { method: 'POST', headers: { ...(await authHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ url: p.image }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.url) throw new Error(j.error || 'failed');
        const { error } = await merchantData.updateProduct(p.id, { image: j.url, images: productPhotos(p).map(src=>src===p.image?j.url:src) });
        if (error) throw error;
        await merchantData.removeStoredImage(p.image);
        ok++;
      } catch { failed++; }
    }
    setMigrating(false);
    reloadProducts();
    notify(`Moved ${ok} photo(s) to Google Drive${failed ? `, ${failed} could not be moved` : ''}.`, failed ? 'error' : 'ok');
  };

  const removeCategory = async (name) => {
    const used = products.filter((p) => (p.category || '').toLowerCase() === name.toLowerCase()).length;
    if (!confirm(`Delete the category "${name}"?${used ? ` ${used} product(s) use it and will become "no category".` : ''}`)) return;
    const { error } = await merchantData.deleteCategory(name);
    if (error) return notify(error.message, 'error');
    await loadCategories();
    reloadProducts();
    notify(`Category "${name}" deleted.`);
  };

  const createCategory = async () => {
    const name = newCat.trim().replace(/\s+/g, ' ');
    if (!name) return;
    const existing = categories.find((c) => c.toLowerCase() === name.toLowerCase());
    if (!existing) {
      const { error } = await merchantData.insertCategories([{ name }]);
      if (error && error.code !== '23505') return notify(error.message, 'error');
      await loadCategories();
    }
    setNp({ ...np, category: existing || name });
    setCreatingCat(false);
    setNewCat('');
    notify(existing ? `Using existing category "${existing}".` : `Category "${name}" created.`);
  };

  const addProduct = async (e) => {
    e.preventDefault();
    if (!photos.items.length) return notify('Choose a product photo.', 'error');
    if(photoSaving.current)return;photoSaving.current=true;
    setSaving(true);
    try {
      const {image,images,uploaded}=await uploadPhotoDraft(photos,merchantData.uploadProductImage,merchantData.removeStoredImage);
      const { error } = await merchantData.insertProducts([{
        title: np.title.trim(), category: np.category || null,
        price: parseFloat(np.price), discount_price: parseFloat(np.discount_price || 0),
        stock: parseInt(np.stock || 0, 10), image, images, description: np.description,
        is_best_seller: np.is_best_seller,
      }]);
      if(error){await discardRejectedUploads(error,uploaded,merchantData.removeStoredImage);throw new Error(error.message);}
      notify('Product saved.');
      setNp(emptyProduct);
      setPhotos({items:[],cover:''});
      reloadProducts();
    } catch (err) {
      notify(err.message || 'Could not save the product.', 'error');
    }
    setSaving(false);photoSaving.current=false;
  };

  const updateProduct = async (id, patch) => {
    const { error } = await merchantData.updateProduct(id, patch);
    if (error) { notify(error.message, 'error'); return false; }
    reloadProducts();
    return true;
  };

  const saveGallery=async()=>{
    if(!galleryProduct||photoSaving.current)return;
    photoSaving.current=true;setUploadingId(galleryProduct.id);
    try{
      const {image,images,uploaded}=await uploadPhotoDraft(galleryDraft,merchantData.uploadProductImage,merchantData.removeStoredImage);
      const {error}=await merchantData.updateProduct(galleryProduct.id,{image,images});
      if(error){await discardRejectedUploads(error,uploaded,merchantData.removeStoredImage);throw new Error(error.message);}
      // Detached existing photos may be shared by another listing or category.
      await reloadProducts();setGalleryProduct(null);notify('Product photos saved.');
    }catch(error){notify(error.message||'Could not save the photos.','error');}
    finally{photoSaving.current=false;setUploadingId(null);}
  };

  const deleteProduct = async (p) => {
    if (!confirm(`Delete "${p.title}"?`)) return;
    const { error } = await merchantData.deleteProduct(p.id);
    if (error) return notify(error.message, 'error');
    await merchantData.removeStoredImage(p.image);
    reloadProducts();
  };

  const setStatus = async (id, status) => {
    const { error } = await merchantData.updateOrder(id, { status });
    if (error) notify(error.message, 'error'); else loadOrders();
  };
  const setPayment = async (id, payment_status) => {
    const { error } = await merchantData.updateOrder(id, { payment_status });
    if (error) notify(error.message, 'error'); else loadOrders();
  };
  const roleWord = (role) => (role === 'owner' ? 'an owner' : role === 'developer' ? 'a developer' : role === 'ta' ? 'a TA' : 'a merchant');
  const addMember = async (e) => {
    e.preventDefault();
    const email = staffEmail.trim().toLowerCase();
    const role = isShopOwner ? newRole : 'merchant';
    if (!email || adding) return;
    setAdding(true);
    try {
      const { data: u, error } = await merchantData.findUser(email);
      if (error) return notify(error.message, 'error');
      if (!u) return notify(`No account uses ${email} yet. Ask them to sign in to the shop once with this email, then add them again.`, 'error');
      if (u.id === profile.id) return notify('That is your own account.');
      if (u.role === role) return notify(`${email} is already ${roleWord(role)}.`);
      if (u.role === 'owner') return notify(`${email} is an owner. Owners can only be changed in the database.`, 'error');
      if (u.role === 'developer' && !isShopOwner) return notify(`${email} is a developer. Only the owner can change that.`, 'error');
      if (u.role === 'ta' && !isShopOwner) return notify(`${email} is a TA. Only the owner can change that.`, 'error');
      const { error: roleError } = await merchantData.updateRole(u.id, role);
      if (roleError) return notify(roleError.message, 'error');
      notify(`${email} is now ${roleWord(role)} and can use the merchant portal.`);
      setStaffEmail('');
      loadTeam();
    } finally { setAdding(false); }
  };
  const changeRole = async (m, role) => {
    const who = m.email || m.phone;
    const question = role === 'customer'
      ? `Remove ${who} from your team?\n\nThey will no longer be able to open the merchant portal. You can add them again later.`
      : role === 'developer'
        ? `Make ${who} a developer?\n\nDevelopers can add and remove merchants, connect Google Drive and clear old orders.`
        : role === 'ta'
          ? `Make ${who} a TA?\n\nTAs can see and update orders and payments only. They cannot edit products, categories, the team or settings.`
          : `Make ${who} a merchant?\n\nMerchants manage products, categories and orders, but not the team.`;
    if (!window.confirm(question)) return;
    const { error } = await merchantData.updateRole(m.id, role);
    if (error) return notify(error.message, 'error');
    notify(role === 'customer' ? `${who} was removed from your team.` : `${who} is now ${roleWord(role)}.`);
    loadTeam();
  };
  // what the signed-in person may do to each team member (the database enforces the same rules)
  const memberActions = (m) => {
    if (!canManage || m.id === profile.id || m.role === 'owner') return null;
    if ((m.role === 'developer' || m.role === 'ta') && !isShopOwner) return null;
    const btn = 'min-h-[36px] px-2 text-xs font-semibold hover:underline';
    const moves = isShopOwner ? ['merchant', 'ta', 'developer'].filter((r) => r !== m.role) : [];
    return (
      <span className="flex shrink-0 flex-wrap items-center">
        {moves.map((r) => <button key={r} onClick={() => changeRole(m, r)} className={`${btn} text-gold-deep`}>Make {r === 'ta' ? 'TA' : r}</button>)}
        <button onClick={() => changeRole(m, 'customer')} className={`${btn} text-[#9b2c1f]`}>Remove</button>
      </span>
    );
  };
  const openTeam = () => {
    setTab('team');
    window.scrollTo(0, 0);
    setTimeout(() => document.getElementById('staff-email')?.focus(), 50);
  };
  const purgeClosedOrders = async () => {
    const closed = orders.filter((o) => ['Delivered', 'Cancelled'].includes(o.status));
    if (closed.length === 0) return notify('No delivered or cancelled orders to remove.');
    const delivered = closed.filter((o) => o.status === 'Delivered');
    const deliveredTotal = delivered.reduce((s, o) => s + Number(o.total || 0), 0);
    const msg = `Permanently delete ${closed.length} order(s): ${delivered.length} delivered and ${closed.length - delivered.length} cancelled?\n\n`
      + `The ${money(deliveredTotal)} from delivered orders will no longer count toward Total Revenue. This cannot be undone.`;
    if (!confirm(msg)) return;
    const { data, error } = await merchantData.purgeClosedOrders();
    if (error) return notify(error.message, 'error');
    notify(`Removed ${data} order(s).`);
    loadOrders();
  };

  const live = orders.filter((o) => o.status !== 'Cancelled');
  const revenue = live.filter((o) => o.payment_status === 'Paid').reduce((s, o) => s + Number(o.total || 0), 0);
  const awaiting = live.filter((o) => o.payment_status !== 'Paid').reduce((s, o) => s + Number(o.total || 0), 0);
  const shownOrders = orders
    .filter((o) => orderFilter === 'All' || (orderFilter === 'Paid' ? o.payment_status === 'Paid' : o.payment_status !== 'Paid'))
    .filter((o) => orderStatus === 'All' || o.status === orderStatus)
    .sort(ORDER_SORTS[orderSort][1]);

  // ---------- display only below: counts, searches and lists for the screens ----------
  const q = orderSearch.trim().toLowerCase();
  const listedOrders = q
    ? shownOrders.filter((o) => [o.id, o.shipping_address?.name, o.shipping_address?.phone, o.payment_details?.trx_id, o.payment_details?.gateway_ref]
      .some((v) => String(v || '').toLowerCase().includes(q)))
    : shownOrders;
  const pq = productSearch.trim().toLowerCase();
  const listedProducts = products
    .filter((p) => !pq || `${p.title} ${p.category || ''}`.toLowerCase().includes(pq))
    .filter((p) => productCategory === 'All' || (productCategory === '' ? !p.category : p.category === productCategory));
  if (PRODUCT_SORTS[productSort][1]) listedProducts.sort(PRODUCT_SORTS[productSort][1]);

  const newOrders = orders.filter((o) => o.status === 'Order Placed');
  const attention = orders.filter((o) => o.payment_details?.needs_attention);
  const toVerify = orders.filter((o) => o.payment_status !== 'Paid' && o.status !== 'Cancelled' && o.payment_details?.trx_id);
  const lowStock = products.filter((p) => p.stock <= 5);
  const orderPages=Math.max(1,Math.ceil(listedOrders.length/50));
  const visibleOrderPage=Math.min(orderPage,orderPages-1);
  const priceNow = Math.max(0, Number(np.price || 0) - Number(np.discount_price || 0));

  const refresh = async () => { setRefreshing(true); await loadOrders(); setRefreshing(false); };
  const openOrder = (id) => { setOrderFilter('All'); setOrderStatus('All'); setOrderSearch(id); setTab('orders'); window.scrollTo(0, 0); };

  const TABS = [
    ['overview', 'Overview', LayoutDashboard, 0],
    ['orders', 'Orders', Receipt, newOrders.length + attention.length],
    ['products', 'Products', Package, 0],
    ['categories', 'Categories', Tags, 0],
    ['team', 'Team', Users, 0],
    ['settings', 'Settings', Settings, 0],
  ].filter(([id]) => !isTA || ['overview', 'orders', 'team'].includes(id));

  return (
    <div className="mx-auto max-w-shop px-4 pb-20 pt-8 sm:px-6 sm:pt-10 lg:px-8">
      {/* page head */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-gold-deep">Staff only</p>
          <h1 className="h-display mt-1.5 text-[36px] sm:text-[44px]">Merchant portal</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-right text-xs leading-tight text-muted sm:block">
            <span className="block">Signed in as</span>
            <span className="block max-w-[220px] truncate font-medium text-ink">{identity}</span>
          </span>
          <span className="tag bg-ink py-1.5 capitalize text-gold-light">
            {isDeveloper ? <Code2 className="h-3.5 w-3.5" /> : isOwner ? <Crown className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}{ROLE_LABEL[profile.role] || profile.role}
          </span>
          {canManage && <button onClick={openTeam} className="btn-line btn-sm"><UserPlus className="h-4 w-4" /> Add team member</button>}
          <button onClick={() => go('/')} className="btn-line btn-sm"><Store className="h-4 w-4" /> View shop</button>
        </div>
      </div>

      {/* tabs */}
      {!ordersReady&&<p role="status" className="mt-5 text-sm text-muted">Loading current orders…</p>}
      {ordersError&&<p role="alert" className="mt-5 text-sm text-muted">Orders could not be refreshed. {orders.length?'The last loaded list is shown. ':''}<button className="link" onClick={loadOrders}>Try again</button></p>}
      <div className="sticky top-0 z-30 -mx-4 mt-7 border-b border-line bg-ivory px-2 sm:mx-0 sm:px-0">
        <div className="portal-tabs scroll-x gap-1" role="tablist" aria-label="Portal sections">
          {TABS.map(([id, label, Icon, badge]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className={`portal-tab relative flex min-h-[48px] shrink-0 items-center gap-2 px-3.5 text-sm font-medium transition-colors ${tab === id ? 'text-ink' : 'text-muted hover:text-ink'}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label}</span>
              {badge > 0 && <span className="portal-tab-badge grid h-5 min-w-[20px] place-items-center rounded-full bg-gold px-1.5 text-[11px] font-bold text-ink tabular">{badge}</span>}
              {tab === id && <span className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-ink" />}
            </button>
          ))}
        </div>
      </div>

      <div key={tab} className="anim-fade-up mt-7">
        {/* ====================== OVERVIEW ====================== */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <Stat icon={Banknote} label="Revenue (paid)" value={money(revenue)} note="Paid orders, not cancelled" dark />
              <Stat icon={Clock} label="Awaiting payment" value={money(awaiting)} note="Unpaid, not cancelled" />
              <Stat icon={PackageCheck} label="Total orders" value={orders.length} note={newOrders.length ? `${newOrders.length} new` : 'No new orders'} />
              <Stat icon={Package} label="Products" value={products.length} note={lowStock.length ? `${lowStock.length} low on stock` : 'Stock looks fine'} />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
              <section className="panel">
                <PanelHead title="Needs your attention" />
                {attention.length + toVerify.length + newOrders.length === 0 ? (
                  <p className="flex items-center gap-2 px-5 pb-6 text-sm text-muted sm:px-6"><Check className="h-4 w-4 text-[#1f6b3a]" /> All caught up. New orders show here.</p>
                ) : (
                  <ul className="divide-y divide-line border-t border-line">
                    {attention.map((o) => (
                      <TodoRow key={`a${o.id}`} onClick={() => openOrder(o.id)} tone="bad" title={`Check payment on ${o.id}`}
                        text={o.payment_details?.attention_reason || 'Money arrived for an order that needs a look.'} />
                    ))}
                    {toVerify.map((o) => (
                      <TodoRow key={`v${o.id}`} onClick={() => openOrder(o.id)} tone="wait" title={`Verify ${o.payment_method} payment · ${money(o.total)}`}
                        text={`Transaction ID ${o.payment_details.trx_id} from ${o.shipping_address?.name || 'customer'}`} />
                    ))}
                    {newOrders.slice(0, 8).map((o) => (
                      <TodoRow key={`n${o.id}`} onClick={() => openOrder(o.id)} title={`New order from ${o.shipping_address?.name || 'a customer'}`}
                        text={`${o.id} · ${money(o.total)} · ${o.payment_method} · ${fmtDay(o.created_at)}`} />
                    ))}
                  </ul>
                )}
              </section>

              <section className="panel">
                <PanelHead title="Low stock" action={lowStock.length > 0 && !isTA && <button onClick={() => setTab('products')} className="link text-sm">Edit stock</button>} />
                {lowStock.length === 0 ? (
                  <p className="px-5 pb-6 text-sm text-muted sm:px-6">Every product has more than 5 in stock.</p>
                ) : (
                  <ul className="divide-y divide-line border-t border-line">
                    {lowStock.slice(0, 8).map((p) => (
                      <li key={p.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                        <Thumb src={p.image} className="h-10 w-10" />
                        <span className="min-w-0 flex-1 truncate text-sm">{p.title}</span>
                        <span className={`text-sm font-semibold tabular ${p.stock <= 0 ? 'text-[#9b2c1f]' : 'text-[#8a4f12]'}`}>{p.stock <= 0 ? 'Sold out' : `${p.stock} left`}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}

        {/* ====================== ORDERS ====================== */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input type="search" value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} className="field pl-10"
                  placeholder="Search order ID, name, phone or transaction ID" aria-label="Search orders" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {['All', 'Unpaid', 'Paid'].map((f) => (
                  <button key={f} onClick={() => setOrderFilter(f)} aria-pressed={orderFilter === f} className={`pill ${orderFilter === f ? 'pill-on' : 'pill-off'}`}>{f}</button>
                ))}
                <button onClick={refresh} className="btn-line btn-sm ml-auto lg:ml-2" title="Orders also refresh every 30 seconds">
                  <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
              <label className="label mb-0 text-xs">Status
                <select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value)} className="field field-sm mt-1 sm:w-48">
                  <option value="All">All statuses</option>
                  {STATUSES.map((st) => <option key={st} value={st}>{st} ({orders.filter((o) => o.status === st).length})</option>)}
                </select>
              </label>
              <label className="label mb-0 text-xs">Sort by
                <select value={orderSort} onChange={(e) => setOrderSort(e.target.value)} className="field field-sm mt-1 sm:w-44">
                  {Object.entries(ORDER_SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
              {(orderStatus !== 'All' || orderFilter !== 'All' || orderSearch) && (
                <button onClick={() => { setOrderStatus('All'); setOrderFilter('All'); setOrderSearch(''); }} className="link col-span-2 min-h-[38px] text-left text-sm sm:ml-1">Clear filters</button>
              )}
            </div>
            <p className="text-xs text-muted">{plural(listedOrders.length, 'order')}. The list updates by itself every 30 seconds.</p>

            {listedOrders.length === 0 ? (
              <div className="panel px-6 py-14 text-center text-sm text-muted">No orders here.</div>
            ) : (
              <div className="panel overflow-hidden">
                <div className="hidden grid-cols-[1.05fr_1.4fr_1.3fr_1fr_1.05fr_1fr] gap-4 border-b border-line bg-sand/50 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted xl:grid">
                  <span>Order</span><span>Customer</span><span>Items</span><span>Total</span><span>Payment</span><span>Status</span>
                </div>
                <ul className="divide-y divide-line">
                  {listedOrders.slice(visibleOrderPage*50,(visibleOrderPage+1)*50).map((o) => {
                    const trx = o.payment_details?.gateway_ref || o.payment_details?.trx_id;
                    const s = o.shipping_address || {};
                    return (
                      <li key={o.id} className={`grid gap-4 px-5 py-5 xl:grid-cols-[1.05fr_1.4fr_1.3fr_1fr_1.05fr_1fr] xl:items-start ${o.payment_details?.needs_attention ? 'bg-[#fdf4f2]' : ''}`}>
                        <div className="flex items-start justify-between gap-3 xl:block">
                          <div>
                            <p className="font-mono text-[13px] font-semibold">{o.id}</p>
                            <p className="mt-0.5 text-xs text-muted" title={fmtDate(o.created_at)}>{fmtDay(o.created_at)}</p>
                            {o.payment_details?.needs_attention && <p className="tag-bad mt-2"><AlertTriangle className="h-3 w-3" /> CHECK PAYMENT</p>}
                          </div>
                          <span className={`tag xl:hidden ${STATUS_STYLE[o.status] || 'bg-sand'}`}>{o.status}</span>
                        </div>

                        <div className="text-sm">
                          <p className="font-medium">{s.name}</p>
                          {s.phone && <a href={`tel:${s.phone}`} className="mt-0.5 inline-flex min-h-[32px] items-center gap-1.5 text-ink/80 hover:text-ink"><Phone className="h-3.5 w-3.5 text-gold-deep" />{s.phone}</a>}
                          <p className="text-xs leading-snug text-muted">{s.address}{s.city ? `, ${s.city}` : ''}</p>
                        </div>

                        <ul className="space-y-0.5 text-[13px] text-ink/85">
                          {(o.items || []).map((i, k) => <li key={k}>{i.title || 'Item'} <span className="text-muted">× {i.qty ?? ''}</span></li>)}
                        </ul>

                        <div>
                          <p className="font-semibold tabular">{money(o.total)}</p>
                          <p className="text-xs text-muted">{o.payment_method}</p>
                          {trx && <p className="mt-0.5 break-all font-mono text-[11px] text-ink/70">{trx}</p>}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 xl:flex-col xl:items-start">
                          {o.payment_status === 'Paid' ? <span className="tag-paid">PAID</span>
                            : o.payment_method === 'Cash on Delivery' ? <span className="tag-cod">COD</span>
                              : <span className="tag-wait">WAITING FOR PAYMENT</span>}
                          <button onClick={() => setPayment(o.id, o.payment_status === 'Paid' ? 'Unpaid' : 'Paid')}
                            className={`btn btn-sm min-h-[34px] ${o.payment_status === 'Paid' ? 'border border-line bg-white text-muted hover:text-ink' : 'border border-[#1f6b3a]/30 bg-[#e5f1e8] text-[#1f6b3a] hover:bg-[#d6eadb]'}`}>
                            {o.payment_status === 'Paid' ? 'Mark unpaid' : <><Check className="h-3.5 w-3.5" /> Mark as paid</>}
                          </button>
                        </div>

                        <div>
                          <label className="sr-only" htmlFor={`st-${o.id}`}>Status of {o.id}</label>
                          <select id={`st-${o.id}`} value={o.status} onChange={(e) => setStatus(o.id, e.target.value)} className="field field-sm">
                            {STATUSES.map((st) => <option key={st}>{st}</option>)}
                          </select>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* ====================== PRODUCTS ====================== */}
        {tab==='orders'&&orderPages>1&&<nav aria-label="Order pages" className="mt-5 flex items-center justify-between gap-3"><button className="btn-line btn-sm" disabled={visibleOrderPage===0} onClick={()=>setOrderPage(visibleOrderPage-1)}>Previous</button><span className="text-sm text-muted">Page {visibleOrderPage+1} of {orderPages}</span><button className="btn-line btn-sm" disabled={visibleOrderPage===orderPages-1} onClick={()=>setOrderPage(visibleOrderPage+1)}>Next</button></nav>}
        {tab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input type="search" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} className="field pl-10" placeholder="Search products" aria-label="Search products" />
              </div>
              <button onClick={() => setShowAdd((v) => !v)} className={showAdd ? 'btn-line' : 'btn-gold'}>
                {showAdd ? <><X className="h-4 w-4" /> Close form</> : <><Plus className="h-4 w-4" /> Add product</>}
              </button>
            </div>

            {(showAdd || products.length === 0) && (
              <section className="panel anim-sheet p-5 sm:p-7">
                <h2 className="font-display text-[26px] font-semibold">Add a product</h2>
                <form onSubmit={addProduct} className="mt-5 grid gap-6 md:grid-cols-[260px_1fr]">
                  <div><span className="label">Product photos</span><ProductPhotos value={photos} onChange={setPhotos} busy={saving} notify={notify} testMode={testMode}/></div>

                  {/* details */}
                  <div className="grid content-start gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="np-title" className="label">Title</label>
                      <input id="np-title" required className="field" placeholder="e.g. Fossil Machine Chronograph" value={np.title} onChange={(e) => setNp({ ...np, title: e.target.value })} />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="np-cat" className="label">Category <span className="font-normal text-muted">(optional)</span></label>
                      <select id="np-cat" className="field" value={creatingCat ? '__new' : np.category}
                        onChange={(e) => {
                          if (e.target.value === '__new') setCreatingCat(true);
                          else { setCreatingCat(false); setNp({ ...np, category: e.target.value }); }
                        }}>
                        <option value="">No category</option>
                        {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                        <option value="__new">+ Create new category…</option>
                      </select>
                      {creatingCat && (
                        <div className="mt-2 flex gap-2">
                          <input className="field" placeholder="New category name" value={newCat} onChange={(e) => setNewCat(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); createCategory(); } }} autoFocus />
                          <button type="button" onClick={createCategory} className="btn-dark">Add</button>
                        </div>
                      )}
                    </div>

                    <div>
                      <label htmlFor="np-price" className="label">Price (৳)</label>
                      <input id="np-price" required type="number" min="0" inputMode="decimal" className="field tabular" value={np.price} onChange={(e) => setNp({ ...np, price: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor="np-disc" className="label">Discount (৳ off)</label>
                      <input id="np-disc" type="number" min="0" inputMode="decimal" className="field tabular" value={np.discount_price} onChange={(e) => setNp({ ...np, discount_price: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor="np-stock" className="label">Stock</label>
                      <input id="np-stock" type="number" min="0" inputMode="numeric" className="field tabular" value={np.stock} onChange={(e) => setNp({ ...np, stock: e.target.value })} />
                    </div>
                    <div className="flex flex-col justify-end">
                      <p className="rounded-xl bg-sand px-4 py-3 text-sm">
                        Customer pays <b className="tabular">{money(priceNow)}</b>
                      </p>
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="np-desc" className="label">Description</label>
                      <textarea id="np-desc" rows={4} className="field" placeholder="Condition, size, what's in the box…" value={np.description} onChange={(e) => setNp({ ...np, description: e.target.value })} />
                    </div>

                    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-medium sm:col-span-2">
                      <input type="checkbox" className="h-4 w-4 accent-[#0e0d0b]" checked={np.is_best_seller} onChange={(e) => setNp({ ...np, is_best_seller: e.target.checked })} />
                      <Star className="h-4 w-4 text-gold-deep" /> Mark as best seller
                    </label>

                    <button disabled={saving} className="btn-gold sm:col-span-2">
                      {saving ? 'Uploading and saving…' : 'Save product'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {galleryProduct&&<section className="panel scroll-mt-24 p-5 sm:p-6" aria-labelledby="gallery-title"><div className="mb-4 flex items-start justify-between gap-3"><div><h2 id="gallery-title" tabIndex="-1" className="font-display text-[26px] font-semibold">Product photos</h2><p className="text-sm text-muted">{galleryProduct.title}</p></div><button type="button" disabled={!!uploadingId} onClick={()=>setGalleryProduct(null)} className="min-h-[44px] min-w-[44px]" aria-label="Close photo editor"><X className="mx-auto h-5 w-5"/></button></div><div className="max-w-2xl"><ProductPhotos value={galleryDraft} onChange={setGalleryDraft} busy={!!uploadingId} notify={notify} testMode={testMode}/></div><div className="mt-5 flex flex-wrap gap-3"><button type="button" disabled={!!uploadingId||!galleryDraft.items.length} onClick={saveGallery} className="btn-gold">{uploadingId?'Uploading and saving…':'Save photos'}</button><button type="button" disabled={!!uploadingId} onClick={()=>setGalleryProduct(null)} className="btn-line">Cancel</button></div></section>}

            <section className="panel overflow-hidden">
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5 sm:px-6">
                <h2 className="font-display text-[26px] font-semibold">Inventory</h2>
                <p className="text-xs text-muted">Edits save when you leave a box.</p>
              </div>
              <div className="grid grid-cols-2 gap-3 px-5 pt-4 sm:flex sm:items-end sm:px-6">
                <label className="label mb-0 text-xs">Category
                  <select value={productCategory} onChange={(e) => setProductCategory(e.target.value)} className="field field-sm mt-1 sm:w-48">
                    <option value="All">All categories ({products.length})</option>
                    {categories.map((c) => <option key={c} value={c}>{c} ({products.filter((p) => p.category === c).length})</option>)}
                    {products.some((p) => !p.category) && <option value="">No category ({products.filter((p) => !p.category).length})</option>}
                  </select>
                </label>
                <label className="label mb-0 text-xs">Sort by
                  <select value={productSort} onChange={(e) => setProductSort(e.target.value)} className="field field-sm mt-1 sm:w-48">
                    {Object.entries(PRODUCT_SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </label>
                <p className="col-span-2 self-center text-xs text-muted sm:ml-auto">{plural(listedProducts.length, 'product')} shown</p>
              </div>
              {listedProducts.length === 0 ? (
                <p className="px-6 pb-8 pt-4 text-sm text-muted">{products.length ? 'No product matches that search or category.' : 'No products yet. Add the first one above.'}</p>
              ) : (
                <>
                  <div className="mt-4 hidden grid-cols-[76px_1.6fr_1.1fr_.8fr_.8fr_.6fr_64px_44px] gap-3 border-y border-line bg-sand/50 px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted lg:grid">
                    <span>Photo</span><span>Product</span><span>Category</span><span>Price ৳</span><span>Discount ৳</span><span>Stock</span><span>Best</span><span />
                  </div>
                  <ul className="mt-4 divide-y divide-line border-t border-line lg:mt-0 lg:border-t-0">
                    {listedProducts.map((p) => (
                      <li key={`${p.id}|${p.title}|${p.category}|${p.price}|${p.discount_price}|${p.stock}|${p.image}|${p.is_best_seller}`}
                        className="grid grid-cols-[76px_1fr] gap-x-4 gap-y-3 px-5 py-4 sm:px-6 lg:grid-cols-[76px_1.6fr_1.1fr_.8fr_.8fr_.6fr_64px_44px] lg:items-center lg:gap-3">
                        <div className="row-span-2 lg:row-span-1">
                          <Thumb src={p.image} className="h-[76px] w-[76px]" />
                          <button type="button" className="mt-1 min-h-[44px] w-full text-xs font-semibold text-gold-deep" onClick={()=>{setGalleryProduct(p);setGalleryDraft(photoDraft(p));}}>Photos ({productPhotos(p).length})</button>
                        </div>

                        <div className="flex items-start gap-2">
                          <input defaultValue={p.title} aria-label="Title" className="field field-sm"
                            onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== p.title) updateProduct(p.id, { title: v }); }} />
                          <button onClick={() => deleteProduct(p)} className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-lg text-muted hover:bg-[#f8e3df] hover:text-[#9b2c1f] lg:hidden" aria-label={`Delete ${p.title}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="col-span-2 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:contents">
                          <div className="col-span-2 sm:col-span-1">
                            <span className="mb-1 block text-[11px] text-muted lg:hidden">Category</span>
                            <select value={p.category || ''} aria-label="Category" onChange={(e) => updateProduct(p.id, { category: e.target.value || null })} className="field field-sm">
                              <option value="">No category</option>
                              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                          </div>
                          {[['price', 'Price ৳'], ['discount_price', 'Discount ৳'], ['stock', 'Stock']].map(([f, l]) => (
                            <div key={f}>
                              <span className="mb-1 block text-[11px] text-muted lg:hidden">{l}</span>
                              <input type="number" min="0" defaultValue={p[f] ?? 0} aria-label={l}
                                className={`field field-sm tabular ${f === 'stock' && p.stock <= 5 ? 'border-[#e8b4aa] bg-[#fdf4f2]' : ''}`}
                                onBlur={(e) => {
                                  const v = f === 'stock' ? parseInt(e.target.value, 10) : parseFloat(e.target.value);
                                  if (!Number.isNaN(v) && v !== Number(p[f])) updateProduct(p.id, { [f]: v });
                                }} />
                            </div>
                          ))}
                          <label className="col-span-2 flex min-h-[38px] cursor-pointer items-center gap-2 text-sm sm:col-span-4 lg:col-span-1 lg:justify-center">
                            <input type="checkbox" className="h-4 w-4 accent-[#0e0d0b]" checked={!!p.is_best_seller} onChange={(e) => updateProduct(p.id, { is_best_seller: e.target.checked })} aria-label="Best seller" />
                            <span className="lg:hidden">Best seller</span>
                          </label>
                          <button onClick={() => deleteProduct(p)} className="hidden h-[38px] w-[38px] place-items-center rounded-lg text-muted hover:bg-[#f8e3df] hover:text-[#9b2c1f] lg:grid" aria-label={`Delete ${p.title}`}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>
        )}

        {/* ====================== CATEGORIES ====================== */}
        {tab === 'categories' && (
          <section className="panel max-w-3xl p-5 sm:p-7">
            <h2 className="font-display text-[26px] font-semibold">Categories</h2>
            <p className="mt-1 text-sm text-muted">Choose the cover shown on the shop for each category. Without a cover, the shop uses a product photo.</p>
            <form className="my-6 rounded-xl border border-line bg-ivory p-4" onSubmit={e=>{e.preventDefault();saveHomeCategories();}}>
              <h3 className="font-semibold">Homepage categories</h3>
              <p className="mt-1 text-sm text-muted">Choose the first four in display order. Reveal more shows the remaining categories.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {homeCategories.map((name,index)=><label key={index} className="label mb-0">Position {index+1}
                  <select className="field mt-1" value={name} disabled={homeSaving} onChange={e=>setHomeCategories(current=>current.map((value,i)=>i===index?e.target.value:value))}>
                    {catRows.map(category=><option key={category} value={category}>{category}</option>)}
                  </select>
                </label>)}
              </div>
              <button className="btn-dark mt-4" disabled={homeSaving||!homeCategories.length}>{homeSaving?'Saving…':'Save homepage categories'}</button>
            </form>
            <form onSubmit={(e) => { e.preventDefault(); createCategory(); }} className="mt-5 flex gap-2">
              <label htmlFor="cat-new" className="sr-only">New category name</label>
              <input id="cat-new" className="field" placeholder="New category, e.g. Watches" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
              <button className="btn-dark"><Plus className="h-4 w-4" /> Add</button>
            </form>
            {categories.length === 0 ? (
              <p className="mt-6 text-sm text-muted">No categories yet.</p>
            ) : (
              <ul className="mt-6 divide-y divide-line rounded-xl border border-line">
                {categories.map((c) => {
                  const n = products.filter((p) => (p.category || '').toLowerCase() === c.toLowerCase()).length;
                  const cover=categoryCovers[c]||products.find(p=>(p.category||'').toLowerCase()===c.toLowerCase())?.image;
                  return (
                    <li key={c} className="grid grid-cols-[64px_minmax(0,1fr)_44px] items-center gap-3 p-3 sm:grid-cols-[84px_minmax(0,1fr)_auto_44px] sm:p-4">
                      <Thumb key={cover||c} src={cover} className="h-[64px] w-[64px] shrink-0 sm:w-[84px]" />
                      <div className="min-w-0 flex-1"><span className="block break-words text-sm font-medium">{c}</span><span className="mt-1 block text-xs text-muted tabular">{plural(n, 'product')}</span></div>
                      <label className={`col-span-3 row-start-2 flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold-deep sm:col-span-1 sm:col-start-3 sm:row-start-1 ${categoryUploading?'cursor-wait opacity-60':'hover:bg-ivory'}`}>
                        <ImagePlus className="h-4 w-4" aria-hidden="true" />
                        {categoryUploading===c?'Uploading…':'Change cover'}
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={!!categoryUploading} aria-label={`Change cover for ${c}`} onChange={e=>{replaceCategoryCover(c,e.target.files?.[0]);e.target.value='';}} />
                      </label>
                      <button onClick={() => removeCategory(c)} disabled={categoryUploading===c} className="col-start-3 row-start-1 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-[#f8e3df] hover:text-[#9b2c1f] sm:col-start-4" aria-label={`Delete category ${c}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* ====================== TEAM ====================== */}
        {tab === 'team' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.15fr] [&>*]:min-w-0">
            <section className="panel self-start p-5 sm:p-7">
              {canManage ? (
                <>
                <div className="flex items-start gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-gold"><UserPlus className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-[24px] font-semibold leading-tight">Add a team member</h2>
                    <p className="mt-1 text-sm text-muted">They get their own access to this portal with their own sign-in.</p>
                  </div>
                </div>
                <ol className="mt-5 space-y-2.5 text-sm">
                  <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sand text-xs font-bold">1</span><span>Ask them to open the shop and <b>sign in once</b> with the email address they will use.</span></li>
                  <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sand text-xs font-bold">2</span><span>Enter that email here{isShopOwner ? ' and choose their role' : ''}. The portal opens for them the next time they visit it.</span></li>
                </ol>
                <form onSubmit={addMember} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="staff-email" className="label">Their email address</label>
                    <input id="staff-email" type="email" required autoComplete="off" className="field" placeholder="name@gmail.com" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} />
                  </div>
                  {isShopOwner && (
                    <fieldset>
                      <legend className="label">Their role</legend>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {[['merchant', 'Merchant', 'Products and orders'], ['ta', 'TA', 'Views and handles orders only'], ['developer', 'Developer', 'Also manages merchants']].map(([value, label, text]) => (
                          <label key={value} className={`flex cursor-pointer flex-col rounded-xl border bg-white p-3 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold ${newRole === value ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/30'}`}>
                            <input type="radio" name="new-role" value={value} checked={newRole === value} onChange={() => setNewRole(value)} className="sr-only" />
                            <span className="font-semibold">{label}</span>
                            <span className="text-xs text-muted">{text}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  <button disabled={adding} className="btn-dark w-full sm:w-auto"><UserPlus className="h-4 w-4" />{adding ? 'Adding…' : `Add as ${isShopOwner ? roleWord(newRole) : 'a merchant'}`}</button>
                </form>
                </>
              ) : (
                <div className="flex items-start gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-gold"><ShieldCheck className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-[24px] font-semibold leading-tight">How the team works</h2>
                    <p className="mt-1 text-sm text-muted">You can see who runs the shop with you. Owners and developers add merchants, and only the owner chooses developers and TAs, so ask the shop owner if someone needs access.</p>
                  </div>
                </div>
              )}
              <div className="mt-6 rounded-xl bg-sand/60 p-4 text-[13px] leading-relaxed text-ink/80">
                <p className="font-semibold text-ink">Who can do what</p>
                <ul className="mt-1.5 space-y-1">
                  <li><b>TAs</b> see and update orders and mark payments. Only the owner can add or remove TAs.</li>
                  <li><b>Merchants</b> add and edit products and categories, update orders and mark payments.</li>
                  <li><b>Developers</b> can also add and remove merchants, connect Google Drive and clear old orders.</li>
                  <li><b>Owners</b> can do everything developers can, and choose who is a developer or a TA.</li>
                </ul>
              </div>
            </section>

            <section className="panel p-5 sm:p-7">
              <div className="flex items-start gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-gold"><Users className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[24px] font-semibold leading-tight">Your team</h2>
                  <p className="mt-1 text-sm text-muted">{teamReady ? `${plural(team.length, 'person', 'people')} can open this portal.` : 'Loading your team…'}</p>
                </div>
              </div>
              {teamReady && TEAM_GROUPS.map(([role, title, empty]) => {
                const people = team.filter((m) => m.role === role);
                return (
                  <div key={role} className="mt-6">
                    <h3 className="flex items-baseline justify-between text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{title}<span className="tabular">{people.length}</span></h3>
                    <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
                      {people.map((m) => (
                        <li key={m.id} className="flex min-h-[56px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                          <span className="min-w-0 flex-1 truncate">{m.email || m.phone}{m.id === profile.id && <span className="text-muted"> · you</span>}</span>
                          {memberActions(m)}
                        </li>
                      ))}
                      {people.length === 0 && <li className="px-4 py-3.5 text-sm text-muted">{empty}</li>}
                    </ul>
                  </div>
                );
              })}
            </section>
          </div>
        )}

        {/* ====================== SETTINGS ====================== */}
        {tab === 'settings' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
            <section className="panel p-5 sm:p-7">
              <div className="flex items-start gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-gold"><HardDrive className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[24px] font-semibold leading-tight">Photo storage: Google Drive</h2>
                  <div className="mt-2 text-sm">
                    {drive === null && <p className="text-muted">Checking…</p>}
                    {testMode && <p className="text-muted">Test photos stay in this browser tab.</p>}
                    {!testMode && drive && !drive.configured && (
                      <p className="text-ink/80">Google Drive is not set up yet, so photos are saved in the site's backup storage. The owner can finish the setup in Cloudflare.</p>
                    )}
                    {drive && drive.configured && !drive.connected && (
                      <p className="text-ink/80"><span className="tag-wait mr-1.5">Not connected</span> Photos are being saved in the site's backup storage until the owner connects the shop's Google account.</p>
                    )}
                    {drive && drive.connected && (
                      <p className="text-ink/80"><span className="tag-paid mr-1.5">Connected</span> Every new photo is saved in the shop's Google Drive.</p>
                    )}
                  </div>
                  {drive && drive.configured && isOwner && (
                    <div className="mt-5 flex flex-wrap gap-2">
                      <button onClick={connectDrive} className="btn-dark btn-sm">
                        {drive.connected ? 'Reconnect Google Drive' : 'Connect Google Drive'}
                      </button>
                      {drive.connected && notInDrive.length > 0 && (
                        <button onClick={moveToDrive} disabled={migrating} className="btn-gold btn-sm h-auto whitespace-normal py-2 text-left">
                          {migrating ? 'Moving photos…' : `Move ${notInDrive.length} existing photo(s) to Google Drive`}
                        </button>
                      )}
                    </div>
                  )}
                  {drive && drive.configured && !drive.connected && !isOwner && (
                    <p className="mt-2 text-xs text-muted">Ask the owner to connect it.</p>
                  )}
                </div>
              </div>
            </section>

            {!isOwner && (
              <section className="panel p-5 text-sm text-muted sm:p-7">
                The shop owner manages the team and cleans up old orders.
              </section>
            )}

            {isOwner && (
              <section className="rounded-2xl border border-[#e8b4aa] bg-[#fdf4f2] p-5 sm:p-7 lg:col-span-2">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="flex items-center gap-2 font-display text-[24px] font-semibold leading-tight text-[#7f2418]"><AlertTriangle className="h-5 w-5" /> Clean up old orders</h2>
                    <p className="mt-1 max-w-xl text-sm text-[#7f2418]/80">
                      Permanently deletes delivered and cancelled orders. Delivered money stops counting toward revenue. This cannot be undone.
                    </p>
                  </div>
                  <button onClick={purgeClosedOrders} className="btn-danger h-auto shrink-0 whitespace-normal py-2.5">
                    <Trash2 className="h-4 w-4" /> Remove delivered and cancelled
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- small display pieces ---------------- */
function Stat({ icon: Icon, label, value, note, dark }) {
  return (
    <div className={`rounded-2xl p-4 sm:p-5 ${dark ? 'spotlight text-ivory' : 'panel'}`}>
      <div className="flex items-center justify-between gap-2">
        <p className={`text-xs font-medium sm:text-[13px] ${dark ? 'text-ivory/70' : 'text-muted'}`}>{label}</p>
        <Icon className={`h-4 w-4 ${dark ? 'text-gold' : 'text-gold-deep'}`} />
      </div>
      <p className="mt-3 truncate text-[22px] font-semibold tabular sm:text-[28px]">{value}</p>
      <p className={`mt-1 text-xs ${dark ? 'text-ivory/50' : 'text-muted'}`}>{note}</p>
    </div>
  );
}

function PanelHead({ title, action }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
      <h2 className="font-display text-[24px] font-semibold leading-tight">{title}</h2>
      {action}
    </div>
  );
}

function TodoRow({ title, text, onClick, tone }) {
  const dot = tone === 'bad' ? 'bg-[#c0392b]' : tone === 'wait' ? 'bg-[#d9902f]' : 'bg-gold';
  return (
    <li>
      <button onClick={onClick} className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-ivory sm:px-6">
        <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{title}</span>
          <span className="block truncate text-xs text-muted">{text}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
      </button>
    </li>
  );
}

function Thumb({ src, className }) {
  return (
    <div className={`relative overflow-hidden rounded-xl bg-sand ${className}`}>
      {src && <img src={safeImage(src)} srcSet={imageSrcSet(src)||undefined} sizes="84px" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />}
    </div>
  );
}
