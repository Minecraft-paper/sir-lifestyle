import {loadCatalogue,loadCategoryNames,inventoryCategories,categoryKey,escapeHtml,safeImage} from '/catalogue-data.js?v=inventory-categories-1';
import {categoryIcon} from '/category-icons.js';
import {cartLimit,cartTotals} from '/cart-model.js';
import {mountAccountUi,startAccount} from '/account.js';
import {showCatalogueError} from '/catalogue-error.js';
window.__page ??= new AbortController();
mountAccountUi();
startAccount();
const pageSession=window.__page;
async function startShop(){
const [products,registeredCategories] = await Promise.all([loadCatalogue(),loadCategoryNames().catch(()=>[])]);
const categories = inventoryCategories(products,registeredCategories);
if(pageSession.signal.aborted)return;
window.__hideIntro?.(); // the loading screen lifts once the products are in
const productImage = product => escapeHtml(safeImage(product.image));
const productImageClass = product => product.image ? `catalog-photo${product.imageFit === 'contain' ? ' catalog-artwork' : ''}` : '';
const categoryLabel = category => category === 'Computer peripherals' ? 'Computer accessories' : category;
const money = value => value == null ? 'Ask for price' : '৳ ' + new Intl.NumberFormat('en-BD',{maximumFractionDigits:0}).format(value);
const byId = id => products.find(p => p.id === id);
const grid = document.querySelector('#product-grid');
const searchInput = document.querySelector('#product-search');
const detailDialog = document.querySelector('#product-dialog');
const bagDialog = document.querySelector('#bag-dialog');
const cataloguePath = '/catalogue/';
const initialParams = new URLSearchParams(location.search);
const requestedCategory = initialParams.get('category');
let activeFilter = grid && (categories.includes(requestedCategory) || (requestedCategory === '__best' && products.some(p => p.bestSeller))) ? requestedCategory : 'all';
if(grid && ['newest','price-low','price-high'].includes(initialParams.get('sort'))) document.querySelector('#product-sort').value = initialParams.get('sort');
if(grid) searchInput.value = initialParams.get('q') || '';
let toastTimer;
let bag = {};
let promoCode = '';
let promoMessage = '';
function readBag() {
bag = {};
try {
  const saved = JSON.parse(localStorage.getItem('sir-lifestyle-bag') || '{}');
  if(saved && typeof saved === 'object' && !Array.isArray(saved)) {
    for(const [id,quantity] of Object.entries(saved)) if(cartLimit(byId(id))>0 && Number.isInteger(quantity) && quantity>0) bag[id]=Math.min(quantity,cartLimit(byId(id)));
  }
} catch { bag = {}; }
}
readBag();

function catalogueUrl(category = 'all',query = '') {
  const params = new URLSearchParams();
  if(category !== 'all') params.set('category',category);
  if(query) params.set('q',query);
  return cataloguePath + (params.size ? `?${params}` : '');
}

function continueShopping() {
  bagDialog.close();
  if(grid) document.querySelector('#shop').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  else (window.__softNav ? window.__softNav(cataloguePath) : location.assign(cataloguePath));
}

function notify(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'),3000);
}

const plural = (n,one,many = one + 's') => `${n} ${n === 1 ? one : many}`;
const time = p => p.createdAt ? new Date(p.createdAt).getTime() : 0;
// "New arrival": the 8 newest database products added in the last three weeks
const newIds = new Set(products.filter(p => time(p) > Date.now() - 21 * 864e5).sort((a,b) => time(b) - time(a)).slice(0,8).map(p => p.id));
const soldOut = p => p.price != null && p.stock <= 0;

function badgesHtml(p) {
  const list = [];
  if(p.discount > 0 && !soldOut(p)) list.push(`<span class="badge badge-dark">Save ${money(p.discount)}</span>`);
  if(newIds.has(p.id) && !soldOut(p)) list.push('<span class="badge badge-gold">New arrival</span>');
  if(p.bestSeller) list.push('<span class="badge badge-light">Best seller</span>');
  return (list.length ? `<span class="badges">${list.slice(0,2).join('')}</span>` : '') + (soldOut(p) ? '<span class="sold-ribbon">Sold out</span>' : '');
}

function cardHtml(p) {
  const id = escapeHtml(p.id);
  return `<article class="product-card${soldOut(p) ? ' is-sold-out' : ''}"><button class="product-open" data-product="${id}" aria-label="View ${escapeHtml(p.name)}, ${money(p.price)}"><div class="product-image"><img src="${productImage(p)}" class="${productImageClass(p)}" alt="${escapeHtml(p.name)} in ${escapeHtml(p.finish)}" loading="lazy" width="480" height="480">${badgesHtml(p)}</div><div class="product-caption"><span class="product-category">${escapeHtml(categoryLabel(p.category))}</span><h3>${escapeHtml(p.name)}</h3><div class="product-finish"><span class="swatch" style="--swatch:${p.swatch}"></span>${escapeHtml(p.finish)}</div><span class="product-price">${money(p.price)}${p.originalPrice ? ` <s>${money(p.originalPrice)}</s>` : ''}</span>${p.price != null && p.stock > 0 && p.stock <= 5 ? `<span class="low-stock">Only ${p.stock} left</span>` : ''}</div></button><div class="product-actions"><button class="card-details" data-product="${id}" aria-label="Details for ${escapeHtml(p.name)}">Details</button><button class="card-add" data-add="${id}" ${cartLimit(p)===0?'disabled':''} aria-label="Add ${escapeHtml(p.name)} to cart">${cartLimit(p)===0?'Sold out':'Add to cart'}</button>${p.price==null?`<a class="card-enquire" href="${escapeHtml(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">Confirm price</a>`:''}</div></article>`;
}

/* ---- catalogue filters beyond category and search (display only) ---- */
const priced = products.filter(p => p.price != null);
const bounds = priced.length ? [Math.floor(Math.min(...priced.map(p => p.price)) / 100) * 100,Math.ceil(Math.max(...priced.map(p => p.price)) / 100) * 100] : [0,0];
const extra = {lo:null,hi:null,inStock:false,soldOut:false,onSale:false};
let page = 1, perPage = 12;
let view = (() => {try {return localStorage.getItem('sir-lifestyle-view') === 'list' ? 'list' : 'grid';} catch {return 'grid';}})();
const extraCount = () => Number(extra.lo != null || extra.hi != null) + Number(extra.inStock) + Number(extra.soldOut) + Number(extra.onSale);
function passesExtra(p) {
  if(extra.lo != null || extra.hi != null) {
    if(p.price == null) return false;
    if(p.price < (extra.lo ?? bounds[0]) || p.price > (extra.hi ?? bounds[1])) return false;
  }
  if(extra.inStock !== extra.soldOut) {
    if(p.price == null) return false;
    if(extra.inStock && p.stock <= 0) return false;
    if(extra.soldOut && p.stock > 0) return false;
  }
  if(extra.onSale && !(p.discount > 0)) return false;
  return true;
}
function matching() {
  const query = searchInput.value.trim().toLowerCase();
  return products.filter(p => (activeFilter === 'all' || (activeFilter === '__best' ? p.bestSeller : categoryKey(p.category) === categoryKey(activeFilter))) && `${escapeHtml(p.name)} ${escapeHtml(categoryLabel(p.category))} ${escapeHtml(p.finish)} ${escapeHtml(p.description)}`.toLowerCase().includes(query));
}

function renderProducts(resetPage = true) {
  if(!grid) return;
  if(resetPage !== false) page = 1;
  const visible = matching().filter(passesExtra);
  const sorting = document.querySelector('#product-sort').value;
  if(sorting === 'price-low') visible.sort((a,b) => (a.price??Infinity)-(b.price??Infinity));
  if(sorting === 'price-high') visible.sort((a,b) => (b.price??-Infinity)-(a.price??-Infinity));
  if(sorting === 'newest') visible.sort((a,b) => time(b) - time(a));
  const pages = Math.max(1,Math.ceil(visible.length / perPage));
  page = Math.min(page,pages);
  const from = (page - 1) * perPage, shown = visible.slice(from,from + perPage);
  grid.classList.toggle('is-list',view === 'list');
  grid.innerHTML = shown.map(cardHtml).join('');
  grid.removeAttribute('aria-busy');
  document.querySelector('#results-count').textContent = visible.length ? `Showing ${from + 1}–${from + shown.length} of ${plural(visible.length,'product')}` : 'No products';
  document.querySelector('#no-results').hidden = visible.length > 0;
  const emptyCategory=activeFilter!=='all'&&activeFilter!=='__best'&&!products.some(p=>categoryKey(p.category)===categoryKey(activeFilter));
  document.querySelector('#no-results h3').textContent=emptyCategory?'No listings in this category yet':'No products found';
  document.querySelector('#no-results p').textContent=emptyCategory?'Explore another category or browse the full collection.':'Try another product name or browse the full collection.';
  renderTags();
  renderPager(pages);
  const filterCount = document.querySelector('#open-filters b');
  if(filterCount) filterCount.textContent = extraCount() || '';
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.view === view)));
  const currentUrl = catalogueUrl(activeFilter,searchInput.value.trim());
  if(location.pathname + location.search !== currentUrl) history.replaceState(null,'',currentUrl);
}

function renderPager(pages) {
  const pager = document.querySelector('#pager');
  if(!pager) return;
  if(pages < 2) {pager.innerHTML = '';return;}
  const nums = [];
  for(let n = 1; n <= pages; n++) {
    if(n === 1 || n === pages || Math.abs(n - page) <= 1) nums.push(n);
    else if(nums.at(-1) !== '…') nums.push('…');
  }
  pager.innerHTML = `<button type="button" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>Previous</button><span class="pager-numbers">${nums.map(n => n === '…' ? '<span aria-hidden="true">…</span>' : `<button type="button" data-page="${n}" aria-label="Page ${n}" ${n === page ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</span><span class="pager-compact">Page ${page} of ${pages}</span><button type="button" data-page="${page + 1}" ${page === pages ? 'disabled' : ''}>Next</button>`;
}

function renderTags() {
  const box = document.querySelector('#filter-tags');
  if(!box) return;
  const tags = [];
  if(extra.lo != null || extra.hi != null) tags.push(['price',`${money(extra.lo ?? bounds[0])} – ${money(extra.hi ?? bounds[1])}`]);
  if(extra.inStock) tags.push(['inStock','In stock']);
  if(extra.soldOut) tags.push(['soldOut','Sold out']);
  if(extra.onSale) tags.push(['onSale','On sale']);
  box.innerHTML = tags.map(([key,label]) => `<button type="button" class="filter-tag" data-clear="${key}" aria-label="Remove filter: ${escapeHtml(label)}">${escapeHtml(label)}<span aria-hidden="true">×</span></button>`).join('') + (tags.length ? '<button type="button" class="filter-clear" data-clear="all">Clear all</button>' : '');
}

function clearExtra(key) {
  if(key === 'price' || key === 'all') {extra.lo = null;extra.hi = null;}
  if(key === 'all') {extra.inStock = false;extra.soldOut = false;extra.onSale = false;}
  else if(key !== 'price') extra[key] = false;
  renderProducts();
  if(filterDialog?.open) renderFilterBody();
}

/* ---- the filters drawer ---- */
let filterDialog;
function renderFilterBody() {
  const base = matching();
  const count = test => base.filter(test).length;
  const lo = extra.lo ?? bounds[0], hi = extra.hi ?? bounds[1];
  const showing = base.filter(passesExtra).length;
  filterDialog.querySelector('.filter-body').innerHTML = `
    ${bounds[1] - bounds[0] >= 200 ? `<fieldset><legend>Price range</legend><div class="price-fields"><label>From<input type="number" inputmode="numeric" min="${bounds[0]}" max="${bounds[1]}" step="100" value="${lo}" data-price="lo"></label><span aria-hidden="true">–</span><label>To<input type="number" inputmode="numeric" min="${bounds[0]}" max="${bounds[1]}" step="100" value="${hi}" data-price="hi"></label></div><p class="filter-hint">In ৳. Pieces without a listed price are hidden while a price range is set.</p></fieldset>` : ''}
    <fieldset><legend>Availability</legend>
      <label class="check-row"><input type="checkbox" data-check="inStock" ${extra.inStock ? 'checked' : ''}><span>In stock</span><b>${count(p => p.price != null && p.stock > 0)}</b></label>
      <label class="check-row"><input type="checkbox" data-check="soldOut" ${extra.soldOut ? 'checked' : ''}><span>Sold out</span><b>${count(p => p.price != null && p.stock <= 0)}</b></label>
    </fieldset>
    <fieldset><legend>Offers</legend>
      <label class="check-row"><input type="checkbox" data-check="onSale" ${extra.onSale ? 'checked' : ''}><span>On sale</span><b>${count(p => p.discount > 0)}</b></label>
    </fieldset>`;
  filterDialog.querySelector('[data-apply]').textContent = `Show ${plural(showing,'product')}`;
  filterDialog.querySelector('.filter-foot [data-clear="all"]').disabled = extraCount() === 0;
}
function openFilters() {
  if(!filterDialog) {
    filterDialog = document.createElement('dialog');
    filterDialog.className = 'filter-dialog';
    filterDialog.setAttribute('aria-labelledby','filter-title');
    filterDialog.innerHTML = '<div class="filter-head"><h2 id="filter-title">Filters</h2><button class="close-button" type="button" data-close-filters aria-label="Close filters">×</button></div><div class="filter-body"></div><div class="filter-foot"><button type="button" class="button filter-reset" data-clear="all">Clear</button><button type="button" class="button primary" data-apply></button></div>';
    document.body.append(filterDialog);
    filterDialog.addEventListener('click',event => {
      if(event.target === filterDialog || event.target.closest('[data-close-filters],[data-apply]')) {filterDialog.close();return;}
      const clear = event.target.closest('[data-clear]');
      if(clear) clearExtra(clear.dataset.clear);
    });
    filterDialog.addEventListener('change',event => {
      const box = event.target.closest('[data-check]');
      if(box) extra[box.dataset.check] = box.checked;
      const price = event.target.closest('[data-price]');
      if(price) {
        const v = Math.round(Number(price.value) / 100) * 100;
        if(price.dataset.price === 'lo') extra.lo = Number.isFinite(v) && v > bounds[0] ? Math.min(v,(extra.hi ?? bounds[1]) - 100) : null;
        else extra.hi = Number.isFinite(v) && v < bounds[1] ? Math.max(v,(extra.lo ?? bounds[0]) + 100) : null;
      }
      renderProducts();renderFilterBody();
    });
  }
  renderFilterBody();
  filterDialog.showModal();
}

function setFilter(category) {
  activeFilter = category;
  document.querySelectorAll('[data-filter]').forEach(button => {
    const selected = button.dataset.filter === category;
    button.classList.toggle('active',selected);
    button.setAttribute('aria-pressed',String(selected));
  });
  const selectedFilter = filterBox?.querySelector('[aria-pressed="true"]');
  if (selectedFilter && filterBox.scrollWidth > filterBox.clientWidth) {
    const strip = filterBox.getBoundingClientRect();
    const button = selectedFilter.getBoundingClientRect();
    if (button.left < strip.left) filterBox.scrollLeft += button.left - strip.left - 4;
    else if (button.right > strip.right) filterBox.scrollLeft += button.right - strip.right + 4;
  }
  renderProducts();
}

function openProduct(id) {
  const p = byId(id);
  if(!p) return;
  document.querySelector('#product-detail').innerHTML = `<div class="detail-layout"><div class="detail-art" style="--product-bg:${p.bg}"><img src="${productImage(p)}" class="${productImageClass(p)}" alt="${escapeHtml(p.name)} in ${escapeHtml(p.finish)}"></div><div class="detail-copy"><span class="eyebrow">${escapeHtml(categoryLabel(p.category))}</span><h2 id="detail-title">${escapeHtml(p.name)}</h2><p class="detail-price">${money(p.price)} ${p.price==null?'':'<span class="currency-label">BDT</span>'}</p><p class="detail-description">${escapeHtml(p.description)}</p><div class="product-finish"><span class="swatch" style="--swatch:${p.swatch}"></span>${escapeHtml(p.finish)}</div><ul class="detail-features">${p.features.map(feature => `<li>${escapeHtml(feature)}</li>`).join('')}</ul><button class="button primary" data-add="${escapeHtml(p.id)}" ${cartLimit(p)===0?'disabled':''}>${cartLimit(p)===0?'Sold out':'Add to cart'}</button>${p.price==null?`<a class="detail-enquire" href="${escapeHtml(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">Confirm price on Instagram</a>`:''}<p class="detail-notice">${p.price==null?'Save this item in your cart, then contact SIR Lifestyle to confirm its price and availability.':`${p.stock} in stock. Prices in Bangladeshi taka.`}</p></div></div>`;
  detailDialog.showModal();
}

function saveBag() {
  let saved = true;
  try { localStorage.setItem('sir-lifestyle-bag',JSON.stringify(bag)); } catch { saved = false; }
  const count = Object.values(bag).reduce((sum,n) => sum+n,0);
  document.querySelectorAll('.bag-count').forEach(el => {el.textContent = count;});
  document.querySelector('#bag-heading-count').textContent = `(${count})`;
  document.querySelector('#bag-heading-count').hidden = count === 0;
  document.querySelectorAll('[data-open-bag]').forEach(button => {
    button.setAttribute('aria-label', `Open cart, ${count} item${count === 1 ? '' : 's'}`);
  });
  window.dispatchEvent(new Event('sir:bag-change'));
  return saved;
}

function addToBag(id) {
  const item=byId(id); if(!cartLimit(item))return;
  if((bag[id] || 0) >= 99) {notify('You have reached the limit of 99 for this product.');return;}
  if((bag[id]||0)>=cartLimit(item)){notify('No more stock available.');return;}
  bag[id] = (bag[id] || 0)+1;
  const saved = saveBag();
  notify(`${byId(id).name} added to your cart${saved ? '' : ' — available this session'}`);
  const addButton = detailDialog.open ? detailDialog.querySelector(`[data-add="${CSS.escape(id)}"]`) : grid?.querySelector(`[data-add="${CSS.escape(id)}"]`);
  if(addButton) {addButton.textContent='Added';setTimeout(() => {if(addButton.isConnected) addButton.textContent='Add to cart';},1400);}
}

function renderBag() {
  const entries = Object.entries(bag);
  document.querySelector('#bag-items').innerHTML = entries.length ? entries.map(([id,quantity]) => {const p=byId(id);return `<article class="bag-item"><img src="${productImage(p)}" class="${productImageClass(p)}" alt="${escapeHtml(p.name)}" style="--product-bg:${p.bg}"><div><div class="bag-item-top"><h3>${escapeHtml(p.name)}</h3><span class="bag-item-price">${money(p.price==null?null:p.price*quantity)}</span></div><p>${escapeHtml(p.finish)}</p>${p.price==null?'<p class="bag-price-pending">Price &amp; availability to be confirmed</p>':''}<div class="bag-item-controls"><div class="quantity"><button data-decrease="${escapeHtml(id)}" aria-label="Decrease quantity of ${escapeHtml(p.name)}" ${quantity === 1 ? 'disabled' : ''}>−</button><output aria-label="Quantity of ${escapeHtml(p.name)}">${quantity}</output><button data-increase="${escapeHtml(id)}" aria-label="Increase quantity of ${escapeHtml(p.name)}" ${quantity >= cartLimit(p) ? 'disabled' : ''}>+</button></div><button class="remove-item" data-remove="${escapeHtml(id)}" aria-label="Remove ${escapeHtml(p.name)} from cart">Remove</button></div></div></article>`;}).join('') : '<div class="empty-bag"><p>Your shopping cart is empty!</p><button class="empty-browse" data-continue>Browse products</button></div>';
  const {subtotal,pendingCount} = cartTotals(products,bag);
  const hasPricedItems = entries.some(([id])=>byId(id).price!=null);
  document.querySelector('#bag-summary').innerHTML = `
    <div class="bag-promo-area"><form class="bag-promo" data-promo-form><label class="sr-only" for="bag-promo-code">Promo code</label><input id="bag-promo-code" name="promo" type="text" placeholder="Promo code" maxlength="40" autocomplete="off" value="${escapeHtml(promoCode)}" required aria-describedby="bag-promo-status"><button type="submit">Apply</button></form><p id="bag-promo-status" class="bag-promo-status" role="status"${promoMessage?'':' hidden'}>${escapeHtml(promoMessage)}</p></div>
    <dl class="bag-totals"><div><dt>${pendingCount&&hasPricedItems?'Priced items subtotal':'Subtotal'}</dt><dd>${!entries.length||hasPricedItems?money(subtotal):'To be confirmed'}</dd></div><div class="bag-grand-total"><dt>Total</dt><dd>${pendingCount?'To be confirmed':money(subtotal)}</dd></div></dl>
    ${entries.length?`<div class="bag-footer-actions"><p class="bag-summary-note">${pendingCount?`${pendingCount} item${pendingCount===1?' needs':'s need'} price confirmation. `:''}Delivery calculated at checkout.</p><a class="button primary bag-checkout" id="payment-checkout" href="/checkout/">Continue to checkout</a><button class="continue-shopping" data-continue>Continue shopping</button></div>`:''}`;
}

function openBag() { if(detailDialog.open) detailDialog.close();renderBag();bagDialog.showModal();document.body.classList.add('cart-open'); }
bagDialog.addEventListener('close',()=>document.body.classList.remove('cart-open'));
bagDialog.addEventListener('input',event=>{if(event.target.id==='bag-promo-code'){promoCode=event.target.value;promoMessage='';const status=bagDialog.querySelector('#bag-promo-status');status.textContent='';status.hidden=true;}});
bagDialog.addEventListener('submit',event=>{
  if(!event.target.matches('[data-promo-form]'))return;
  event.preventDefault();
  promoCode=event.target.elements.promo.value.trim();
  promoMessage='Promo codes are not available yet. Your total is unchanged.';
  const status=bagDialog.querySelector('#bag-promo-status');status.textContent=promoMessage;status.hidden=false;
});


const categoryLinks=categories.map(c=>`<a href="${escapeHtml(catalogueUrl(c))}">${escapeHtml(c)}</a>`).join('');
document.querySelector('.filters')?.replaceChildren();
const filterBox=document.querySelector('.filters');
if(filterBox)filterBox.innerHTML=[['all','All products'],...(products.some(p=>p.bestSeller)?[['__best','Best sellers']]:[]),...categories.map(c=>[c,c])].map(([key,label])=>`<button class="filter" data-filter="${escapeHtml(key)}" aria-pressed="false">${escapeHtml(label)}</button>`).join('');
document.querySelectorAll('[aria-label="Footer categories"]').forEach(n=>n.innerHTML='<h2>Shop categories</h2>'+categoryLinks);
document.querySelector('#mobile-nav').innerHTML='<a href="/catalogue/">All products</a>'+categoryLinks+'<a href="/orders/">My orders</a><a href="/merchant-portal/">Merchant portal</a>';
const catGrid=document.querySelector('.category-grid');
if(catGrid){
  catGrid.innerHTML=categories.map(c=>{const listings=products.filter(p=>categoryKey(p.category)===categoryKey(c)),p=listings[0],n=listings.length;return `<a href="${escapeHtml(catalogueUrl(c))}">${p?`<img src="${productImage(p)}" alt="">`:categoryIcon(c)}<span>${escapeHtml(c)}<small>${n?`${n} ${n===1?'listing':'listings'}`:'No listings yet'}</small></span></a>`;}).join('');
  catGrid.classList.toggle('has-many-categories',categories.length>4);
  catGrid.removeAttribute('aria-busy');
  if(!categories.length)catGrid.innerHTML='<p>No categories are listed yet.</p>';
}
const hero=document.querySelector('.hero-feature');
if(hero&&!products.length)hero.remove();
if(hero&&products.length){
  const p=products.find(p=>p.category==='Watches')||products[0];
  const watchCutout=p.id==='ig-DZiXOqnT17l';
  const image=watchCutout?'/assets/products/brown-dial-watch.webp':productImage(p);
  hero.classList.toggle('hero-watch-cutout',watchCutout);
  hero.dataset.product=p.id;
  hero.setAttribute('aria-label','View '+p.name);
  hero.innerHTML=`<span class="feature-art"><img class="catalog-artwork" src="${image}" alt="${escapeHtml(p.name)}"></span><span class="feature-caption"><span class="eyebrow">${escapeHtml(p.category)}</span><span class="feature-name">${escapeHtml(p.name)}</span><span class="feature-bottom"><span class="feature-price">${money(p.price)}</span><span class="feature-link">View details</span></span></span><span class="feature-tag">Discover</span>`;
}

document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click',() => setFilter(button.dataset.filter)));
document.querySelector('#open-filters')?.addEventListener('click',openFilters);
document.querySelector('#filter-tags')?.addEventListener('click',event => {const b = event.target.closest('[data-clear]');if(b) clearExtra(b.dataset.clear);});
document.querySelector('#per-page')?.addEventListener('change',event => {perPage = Number(event.target.value) || 12;renderProducts();});
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click',() => {view = b.dataset.view;try {localStorage.setItem('sir-lifestyle-view',view);} catch {}renderProducts(false);}));
document.querySelector('#pager')?.addEventListener('click',event => {
  const b = event.target.closest('[data-page]');
  if(!b || b.disabled) return;
  page = Number(b.dataset.page);renderProducts(false);
  document.querySelector('#shop').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
});
const newGrid = document.querySelector('#new-grid');
if(newGrid) {
  const list = [...products].sort((a,b) => Number(soldOut(a)) - Number(soldOut(b)) || time(b) - time(a)).slice(0,8);
  newGrid.innerHTML = list.map(cardHtml).join('');
  const all = document.querySelector('#browse-all');
  if(all) all.textContent = `Browse all ${plural(products.length,'product')}`;
  newGrid.addEventListener('click',event => {const add = event.target.closest('[data-add]');if(add) {addToBag(add.dataset.add);return;} const open = event.target.closest('[data-product]');if(open) openProduct(open.dataset.product);});
}

searchInput.addEventListener('input',renderProducts);
document.querySelector('#reset-search')?.addEventListener('click',() => {searchInput.value='';setFilter('all');searchInput.focus();});
grid?.addEventListener('click',event => {const add=event.target.closest('[data-add]');if(add) {addToBag(add.dataset.add);return;} const button=event.target.closest('[data-product]');if(button) openProduct(button.dataset.product);});
document.querySelectorAll('[data-open-bag]').forEach(button => button.addEventListener('click',openBag));
document.querySelectorAll('.hero-feature').forEach(button => button.addEventListener('click',() => openProduct(button.dataset.product)));
document.querySelector('[data-close-product]').addEventListener('click',() => detailDialog.close());
document.querySelector('[data-close-bag]').addEventListener('click',() => bagDialog.close());
detailDialog.addEventListener('click',event => {const button=event.target.closest('[data-add]');if(button) addToBag(button.dataset.add);});
bagDialog.addEventListener('click',event => {
  const button = event.target.closest('button');
  if(!button) return;
  if(button.hasAttribute('data-continue')) {continueShopping();return;}
  const action = ['decrease','increase','remove'].find(key => button.dataset[key]);
  if(!action) return;
  const id = button.dataset[action];
  if(action === 'remove') delete bag[id];
  else bag[id] = Math.max(1,Math.min(cartLimit(byId(id)),bag[id]+(action === 'increase' ? 1 : -1)));
  saveBag();renderBag();
  const nextTarget = document.querySelector(`[data-${action}="${CSS.escape(id)}"]:not([disabled])`) || document.querySelector(`[data-increase="${CSS.escape(id)}"]`) || document.querySelector('[data-close-bag]');
  nextTarget?.focus();
});

for(const dialog of [detailDialog,bagDialog]) dialog.addEventListener('click',event => {if(event.target === dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) dialog.close();}});
const menuButton = document.querySelector('.menu-trigger');
const mobileNav = document.querySelector('#mobile-nav');
function closeMenu() {menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Open menu');mobileNav.hidden=true;}
menuButton.addEventListener('click',() => {const opening=menuButton.getAttribute('aria-expanded')!=='true';menuButton.setAttribute('aria-expanded',String(opening));menuButton.setAttribute('aria-label',opening?'Close menu':'Open menu');mobileNav.hidden=!opening;});
mobileNav.querySelectorAll('a').forEach(link => link.addEventListener('click',closeMenu));
document.querySelector('[data-focus-search]')?.addEventListener('click', () => {
  closeMenu();
  searchInput.scrollIntoView({ block: 'center', behavior: 'instant' });
  searchInput.focus({ preventScroll: true });
});
document.addEventListener('keydown',event => {if(event.key==='Escape' && !mobileNav.hidden){closeMenu();menuButton.focus();}},{signal:window.__page.signal});
window.addEventListener('pageshow',event => {if(event.persisted) {readBag();saveBag();if(bagDialog.open) renderBag();}},{signal:window.__page.signal});
document.querySelector('#product-sort')?.addEventListener('change',renderProducts);
document.querySelector('#search-form').addEventListener('submit',event => {event.preventDefault();if(!grid){const to=catalogueUrl('all',searchInput.value.trim());window.__softNav?window.__softNav(to):location.assign(to);return;}setFilter('all');document.querySelector('#shop').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
document.querySelector('#year').textContent = new Date().getFullYear();
if(grid) setFilter(activeFilter);
else {
  const redirectLegacyShop = () => {if(location.hash === '#shop') location.replace(cataloguePath);};
  window.addEventListener('hashchange',redirectLegacyShop,{signal:window.__page.signal});
  redirectLegacyShop();
}
saveBag();

const productCarousel = document.querySelector('.product-carousel');
if(productCarousel) productCarousel.hidden = products.length === 0;
if(productCarousel && products.length) {
  const stage = document.querySelector('#spotlight-stage');
  const indicators = document.querySelector('#slideshow-indicators');
  const status = document.querySelector('#slideshow-status');
  const groups = Array.from({length:Math.ceil(products.length / 3)},(_,page) => Array.from({length:3},(_,slot) => products[(page * 3 + slot) % products.length]));
  let groupIndex = 0;
  let keyboardFocus = false;
  let inView = false;
  let rotationTimer;
  let touchStart;
  let suppressSlideClick = false;
  let rotationPaused = false;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const rotationControl = document.createElement('button');
  rotationControl.type = 'button';
  rotationControl.className = 'rotation-control';
  rotationControl.textContent = 'Pause';
  rotationControl.setAttribute('aria-label','Pause product rotation');
  rotationControl.setAttribute('aria-pressed','false');
  indicators.after(rotationControl);
  rotationControl.addEventListener('click',()=>{rotationPaused=!rotationPaused;rotationControl.textContent=rotationPaused?'Resume':'Pause';rotationControl.setAttribute('aria-label',rotationPaused?'Resume product rotation':'Pause product rotation');rotationControl.setAttribute('aria-pressed',String(rotationPaused));scheduleRotation();});
  reduceMotion.addEventListener('change',scheduleRotation,{signal:pageSession.signal});

  indicators.innerHTML = groups.map((group,index) => `<button class="slideshow-indicator" type="button" data-slide="${index}" aria-label="Show product group ${index + 1} of ${groups.length}: ${group.map(p => escapeHtml(p.name)).join(', ')}" aria-controls="spotlight-stage"><span aria-hidden="true"></span></button>`).join('');
  const dots = [...indicators.children];

  function scheduleRotation() {
    clearInterval(rotationTimer);
    if(rotationPaused || reduceMotion.matches || keyboardFocus || !inView || document.hidden || groups.length < 2) return;
    rotationTimer = setInterval(() => {
      if(!detailDialog.open && !bagDialog.open) showGroup(groupIndex + 1);
    },4000);
  }

  function showGroup(index,manual = false) {
    groupIndex = (index + groups.length) % groups.length;
    stage.querySelectorAll('.is-leaving').forEach(layer => layer.remove());
    const outgoing = stage.querySelector('.spotlight-set');
    if(outgoing) {
      outgoing.classList.add('is-leaving');
      outgoing.setAttribute('aria-hidden','true');
      outgoing.inert = true;
      setTimeout(() => outgoing.remove(),900);
    }
    const group = groups[groupIndex];
    stage.insertAdjacentHTML('beforeend',`<div class="spotlight-set" role="group" aria-roledescription="slide" aria-label="Product group ${groupIndex + 1} of ${groups.length}" aria-hidden="false">${group.map((p,slot) => `<button type="button" data-product="${escapeHtml(p.id)}" aria-label="View ${escapeHtml(p.name)}" class="spotlight-card${p.image ? ' has-photo' : ''}" style="--card-color:${p.bg};--card-delay:${slot * 70}ms"><img src="${productImage(p)}" alt="${escapeHtml(p.name)}" width="480" height="480" draggable="false"><span class="spotlight-name" aria-hidden="true">${escapeHtml(p.name)}</span></button>`).join('')}</div>`);
    dots.forEach((dot,i) => dot.setAttribute('aria-current',String(i === groupIndex)));
    if(manual) status.textContent = `${group.map(p => p.name).join(', ')}. Product group ${groupIndex + 1} of ${groups.length}.`;
    groups[(groupIndex + 1) % groups.length].forEach(p => {const image = new Image();image.src = productImage(p);});
    scheduleRotation();
  }

  productCarousel.querySelectorAll('.spotlight-arrow').forEach(arrow => {
    arrow.hidden = groups.length < 2;
    arrow.addEventListener('click',() => showGroup(groupIndex + Number(arrow.dataset.step),true));
  });
  indicators.addEventListener('click',event => {
    const dot = event.target.closest('[data-slide]');
    if(dot) showGroup(Number(dot.dataset.slide),true);
  });
  productCarousel.addEventListener('focusin',event => {keyboardFocus = event.target.matches(':focus-visible');scheduleRotation();});
  productCarousel.addEventListener('focusout',() => requestAnimationFrame(() => {keyboardFocus = productCarousel.contains(document.activeElement) && document.activeElement.matches(':focus-visible');scheduleRotation();}));
  productCarousel.addEventListener('keydown',event => {
    if(event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    keyboardFocus = true;
    showGroup(groupIndex + (event.key === 'ArrowLeft' ? -1 : 1),true);
    dots[groupIndex].focus();
  });
  stage.addEventListener('pointerdown',event => {
    if(event.pointerType === 'touch') touchStart = {x:event.clientX,y:event.clientY};
  });
  stage.addEventListener('pointerup',event => {
    if(!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if(Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {suppressSlideClick = true;showGroup(groupIndex + (dx < 0 ? 1 : -1),true);}
  });
  stage.addEventListener('click',event=>{if(suppressSlideClick){suppressSlideClick=false;return;}const button=event.target.closest('[data-product]');if(button)openProduct(button.dataset.product);});
  stage.addEventListener('pointerdown',()=>{suppressSlideClick=false;});
  stage.addEventListener('pointercancel',() => {touchStart = null;suppressSlideClick=false;});
  document.addEventListener('visibilitychange',scheduleRotation,{signal:window.__page.signal});
  window.__page.signal.addEventListener('abort',() => clearInterval(rotationTimer));
  if('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting && entries[0].intersectionRatio >= .2;
      scheduleRotation();
    },{threshold:[0,.2]});
    observer.observe(productCarousel);
  } else inView = true;
  showGroup(0);
}

if(location.hash === '#cart') openBag();
}
startShop().catch(()=>{if(!pageSession.signal.aborted)showCatalogueError();});
