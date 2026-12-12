import {mountPhotoSwipes,mountCartSwipes} from '/swipe.js?v=cart-drag-1';
import {productPhotos} from '/product-photos.js';
import {loadCatalogue,loadCategoryDetails,inventoryCategories,homepageCategoryNames,categoryKey,escapeHtml,safeImage,imageAttrs,imageSrcSet} from '/catalogue-data.js?v=gallery-1';
import {cartLimit,cartTotals} from '/cart-model.js';
import {money as formatMoney} from '/checkout-model.js?v=security-1';
import {mountAccountUi,startAccount} from '/account.js?v=ta-role-1';
import {showCatalogueError} from '/catalogue-error.js?v=hero-reference-1';
import {cataloguePath,cataloguePageForPath,categoryMatchesPage,catalogueUrl,categoryHref,technologyPage,dronesPage} from '/catalogue-routes.js';
window.__page ??= new AbortController();
export const prepareShop=()=>Promise.all([loadCatalogue(),loadCategoryDetails().catch(()=>[])]);
export function mountShop(prepared){
  const session=window.__page;
  return startShop(session,prepared).catch(()=>{if(!session.signal.aborted)showCatalogueError();});
}

async function startShop(pageSession,prepared){
document.addEventListener('click',event=>{if(!event.target.closest('a[data-product]'))return;if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey){event.stopPropagation();return;}event.preventDefault();},{capture:true,signal:pageSession.signal});
mountAccountUi();
startAccount();
if(prepared?.error)throw prepared.error;
const [products,categoryRows] = prepared || await prepareShop();
const categories = inventoryCategories(products,categoryRows.map(row=>row.name));
const categoryCovers=new Map(categoryRows.map(row=>[categoryKey(row.name),row.coverImage]));
if(pageSession.signal.aborted)return;
window.__hideIntro?.(); // the loading screen lifts once the products are in
const photoFallback='/assets/product-photo-unavailable.svg';
const productImage = product => {const src=safeImage(product.image);return escapeHtml(src==='/assets/sir-mark.webp'?photoFallback:src);};
document.addEventListener('error',event=>{
  const image=event.target;
  if(!(image instanceof HTMLImageElement)||!image.matches('.catalog-photo,.product-gallery img,.home-hero-feature img,.spotlight-card img')||image.getAttribute('src')===photoFallback)return;
  image.removeAttribute('srcset');image.removeAttribute('sizes');image.alt='Photo unavailable';image.src=photoFallback;
},{capture:true,signal:pageSession.signal});
const productImageClass = product => product.image ? `catalog-photo${product.imageFit === 'contain' ? ' catalog-artwork' : ''}` : '';
const categoryLabel = category => category === 'Computer peripherals' ? 'Computer accessories' : category;
const money = value => value == null ? 'Ask for price' : formatMoney(value);
const byId = id => products.find(p => p.id === id);
const grid = document.querySelector('#product-grid');
const searchInput = document.querySelector('#product-search');
const detailDialog = document.querySelector('#product-dialog');
const detailRoot=document.querySelector('#product-detail');
const productPageRoot=document.querySelector('#product-page-detail');
const desktopProduct=matchMedia('(min-width:901px)');
const currentProductRoot=()=>detailDialog.open?detailRoot:productPageRoot||detailRoot;
const bagDialog = document.querySelector('#bag-dialog');
const cataloguePage = grid ? cataloguePageForPath(location.pathname) : null;
const pageProducts = products.filter(p => categoryMatchesPage(p.category,cataloguePage));
const filterCategories = !cataloguePage ? categories : cataloguePage === technologyPage
  ? categories.filter(category => categoryMatchesPage(category,technologyPage)
    && categoryKey(category) !== 'technology' && !categoryMatchesPage(category,dronesPage))
  : [];
const hasBestSellers = pageProducts.some(p => p.bestSeller);
const initialParams = new URLSearchParams(location.search);
const requestedCategory = initialParams.get('category');
let activeFilter = requestedCategory === '__best' && hasBestSellers
  ? '__best'
  : filterCategories.find(category => categoryKey(category) === categoryKey(requestedCategory)) || 'all';
if(grid && ['newest','price-low','price-high'].includes(initialParams.get('sort'))) document.querySelector('#product-sort').value = initialParams.get('sort');
if(grid) searchInput.value = initialParams.get('q') || '';
let toastTimer;
const addButtonContents = new WeakMap();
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
const soldOut = p => p.price != null && p.stock <= 0;

function badgesHtml(p) {
  const list = [];
  if(p.discount > 0 && !soldOut(p)) list.push(`<span class="badge badge-dark">Save ${money(p.discount)}</span>`);
  if(p.bestSeller) list.push('<span class="badge badge-light">Best seller</span>');
  return (list.length ? `<span class="badges">${list.slice(0,2).join('')}</span>` : '') + (soldOut(p) ? '<span class="sold-ribbon">Sold out</span>' : '');
}

function cardHtml(p,sizes=grid?'(max-width:900px) 45vw, 400px':'(max-width:600px) 45vw, (max-width:900px) 30vw, 280px') {
  const id = escapeHtml(p.id);
  const unavailable = cartLimit(p) === 0;
  return `<article class="product-card${soldOut(p) ? ' is-sold-out' : ''}"><a class="product-open" href="/product/?id=${encodeURIComponent(p.id)}" data-product="${id}" aria-label="View ${escapeHtml(p.name)}, ${money(p.price)}"><div class="product-image"><img src="${productImage(p)}"${imageAttrs(p.image,sizes)} class="${productImageClass(p)}" alt="${escapeHtml(p.name)} in ${escapeHtml(p.finish)}" loading="lazy" width="480" height="480">${badgesHtml(p)}</div><div class="product-caption"><span class="product-category">${escapeHtml(categoryLabel(p.category))}</span><h3>${escapeHtml(p.name)}</h3>${p.price != null && p.stock > 0 && p.stock <= 5 ? `<span class="low-stock">Only ${p.stock} left</span>` : ''}</div></a><div class="product-actions"><span class="product-price">${money(p.price)}${p.originalPrice ? ` <s>${money(p.originalPrice)}</s>` : ''}</span><button class="card-add" data-add="${id}" ${unavailable?'disabled':''} title="${unavailable?'Sold out':'Add to cart'}" aria-label="${unavailable?'Sold out: '+escapeHtml(p.name):'Add '+escapeHtml(p.name)+' to cart'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14l1 14H4L5 7ZM9 7V5a3 3 0 0 1 6 0v2M9 14h6M12 11v6"/></svg></button></div></article>`;
}

/* ---- catalogue filters beyond category and search (display only) ---- */
const priced = pageProducts.filter(p => p.price != null);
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
  return pageProducts.filter(p => (activeFilter === 'all' || (activeFilter === '__best' ? p.bestSeller : categoryKey(p.category) === categoryKey(activeFilter))) && `${escapeHtml(p.name)} ${escapeHtml(categoryLabel(p.category))} ${escapeHtml(p.finish)} ${escapeHtml(p.description)}`.toLowerCase().includes(query));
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
  grid.innerHTML = shown.map(p=>cardHtml(p)).join('');
  syncCartButtons();
  grid.removeAttribute('aria-busy');
  const resultsCount=document.querySelector('#results-count');
  resultsCount.textContent=plural(visible.length,'product');
  resultsCount.setAttribute('aria-label',visible.length?`Showing ${from + 1}–${from + shown.length} of ${plural(visible.length,'product')}`:'No products');
  document.querySelector('#no-results').hidden = visible.length > 0;
  const emptyCategory=(!pageProducts.length && Boolean(cataloguePage))
    || (activeFilter!=='all' && activeFilter!=='__best' && !pageProducts.some(p=>categoryKey(p.category)===categoryKey(activeFilter)));
  document.querySelector('#no-results h3').textContent=emptyCategory?'No listings in this category yet':'No products found';
  document.querySelector('#no-results p').textContent=emptyCategory?'Explore another category or browse the full collection.':'Try another product name or browse the full collection.';
  renderTags();
  renderPager(pages);
  const filterCount = document.querySelector('#open-filters b');
  if(filterCount) filterCount.textContent = extraCount() || '';
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.view === view)));
  const currentUrl = catalogueUrl(activeFilter,searchInput.value.trim(),cataloguePage?.path,sorting);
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
  const selectedHref = categoryHref(category);
  for(const link of filterBox?.querySelectorAll('a.filter') || []) {
    const selected = link.getAttribute('href') === selectedHref;
    link.classList.toggle('active', selected);
    if(selected) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  const selectedFilter = filterBox?.querySelector('[aria-pressed="true"], [aria-current="true"]');
  if (selectedFilter && filterBox.scrollWidth > filterBox.clientWidth) {
    const strip = filterBox.getBoundingClientRect();
    const button = selectedFilter.getBoundingClientRect();
    if (button.left < strip.left) filterBox.scrollLeft += button.left - strip.left - 4;
    else if (button.right > strip.right) filterBox.scrollLeft += button.right - strip.right + 4;
  }
  renderProducts();
}

function galleryHtml(p,sheet=false){
  const photos=productPhotos(p);if(!photos.length)photos.push(photoFallback);
  const sizes=sheet?'100vw':'(max-width:1400px) 50vw, 650px';
  return '<div class="product-gallery" data-gallery-id="'+escapeHtml(p.id)+'"><div class="'+(sheet?'detail-art':'product-stage')+'"'+(photos.length>1?' data-swipe="gallery"':'')+'><img class="'+productImageClass(p)+'" src="'+escapeHtml(safeImage(photos[0]))+'"'+imageAttrs(photos[0],sizes)+' data-gallery-main alt="'+escapeHtml(p.name)+'" width="800" height="800"></div>'+(photos.length>1?'<div class="product-gallery-thumbs" role="group" aria-label="Product photos">'+photos.map((photo,index)=>'<button type="button" data-gallery-index="'+index+'" aria-label="View photo '+(index+1)+'" aria-pressed="'+(index===0)+'"><img src="'+escapeHtml(safeImage(photo))+'"'+imageAttrs(photo,'72px')+' alt="" width="72" height="72"></button>').join('')+'</div>':'')+'</div>';
}
function quantityHtml(p){
  return '<div class="detail-cart-controls"><div class="detail-quantity" data-quantity-id="'+escapeHtml(p.id)+'" role="group" aria-label="Quantity in cart" hidden><button type="button" data-quantity-step="-1" aria-label="Decrease quantity of '+escapeHtml(p.name)+'">−</button><output aria-label="Quantity in cart" aria-live="polite" aria-atomic="true">0</output><button type="button" data-quantity-step="1" aria-label="Increase quantity of '+escapeHtml(p.name)+'">+</button></div><button class="button primary" data-add="'+escapeHtml(p.id)+'" '+(cartLimit(p)===0?'disabled':'')+'>'+(cartLimit(p)===0?'Sold out':'Add to cart')+'</button></div>';
}
function openProduct(id){
  if(!byId(id))return;
  if(!desktopProduct.matches){openProductSheet(id);return;}
  const url='/product/?id='+encodeURIComponent(id);
  window.__softNav?window.__softNav(url):location.assign(url);
}
function renderProductPage(id){
  const p=byId(id);
  if(!p){productPageRoot.innerHTML='<section class="product-unavailable"><h1>Product unavailable</h1><p>This listing is no longer available.</p><a class="button dark" href="/catalogue/">Browse the catalogue</a></section>';productPageRoot.removeAttribute('aria-busy');return;}
  if(!desktopProduct.matches){
    const url=new URL(categoryHref(p.category),location.origin);url.searchParams.set('product',id);
    window.__softNav?window.__softNav(url.href,{replace:true}):location.replace(url.href);return;
  }
  const priced=p.price!=null,saving=priced&&p.originalPrice>p.price?p.originalPrice-p.price:0;
  const availability=!priced?'Price & availability on request':p.stock>0?'In stock':'Sold out';
  const description=p.description.split('\n').filter(line=>!p.features.includes(line.trim())).join('\n').trim();
  const instagram=escapeHtml(p.sourceUrl||'https://www.instagram.com/sirlifestyle.bd/');
  const watches=categoryMatchesPage(p.category,cataloguePageForPath('/catalogue/watches/'));
  const pool=products.filter(other=>other.id!==p.id&&(!watches||categoryMatchesPage(other.category,cataloguePageForPath('/catalogue/watches/'))));
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  if(!watches)pool.sort((a,b)=>Number(categoryKey(b.category)===categoryKey(p.category))-Number(categoryKey(a.category)===categoryKey(p.category)));
  const related=pool.slice(0,watches?7:3);
  productPageRoot.innerHTML='<nav class="product-breadcrumb" aria-label="Breadcrumb"><a href="/catalogue/">Catalogue</a><span aria-hidden="true">/</span><a href="'+escapeHtml(categoryHref(p.category))+'">'+escapeHtml(categoryLabel(p.category))+'</a></nav><section class="product-page-layout">'+galleryHtml(p)+'<article class="product-page-info"><span class="eyebrow">'+escapeHtml(categoryLabel(p.category))+'</span><h1 id="product-page-title">'+escapeHtml(p.name)+'</h1><div class="detail-price-row"><p class="detail-price">'+money(p.price)+'</p>'+(saving?'<s class="detail-original">'+money(p.originalPrice)+'</s><span class="detail-saving">Save '+money(saving)+'</span>':'')+'</div><p class="detail-stock '+(!priced?'is-unconfirmed':p.stock<=0?'is-sold-out':'')+'">'+availability+'</p><p class="product-page-description">'+escapeHtml(description)+'</p><div class="detail-actions">'+quantityHtml(p)+'<a class="detail-enquire" href="'+instagram+'" target="_blank" rel="noopener noreferrer">'+(priced?'Ask a question':'Ask for price')+' <span aria-hidden="true">↗</span></a></div><p class="detail-purchase-note" data-cart-only data-availability="'+availability+'" role="status">'+availability+'</p><div class="product-specifications"><details open><summary>Product specifications</summary><dl><div><dt>Category</dt><dd>'+escapeHtml(categoryLabel(p.category))+'</dd></div></dl>'+(p.features.length?'<ul>'+p.features.map(feature=>'<li>'+escapeHtml(feature)+'</li>').join('')+'</ul>':'')+'</details><details><summary>Delivery &amp; returns</summary><p>Confirm delivery charges and return terms with the shop before ordering.</p><a href="'+instagram+'" target="_blank" rel="noopener noreferrer">Contact SIR Lifestyle ↗</a></details></div></article></section>'+(related.length?'<section class="product-page-related'+(watches?' is-watch':'')+'" aria-labelledby="related-title"><div class="product-related-heading"><h2 id="related-title">'+(watches?'More watches.':'Explore SIR Collection')+'</h2><a href="'+escapeHtml(watches?'/catalogue/watches/':'/catalogue/')+'">View all '+(watches?'watches':'products')+' ↗</a></div><div class="product-grid product-related-grid" style="--related-columns:'+related.length+'">'+related.map(other=>cardHtml(other,watches?'(max-width:1400px) 15vw, 190px':'(max-width:1400px) 30vw, 420px')).join('')+'</div><p class="detail-more-note" role="status"></p></section>':'');
  if(watches){
    const available=products.filter(other=>other.id!==p.id&&!related.some(item=>item.id===other.id));
    available.sort((a,b)=>Number(categoryMatchesPage(a.category,cataloguePageForPath('/catalogue/watches/')))-Number(categoryMatchesPage(b.category,cataloguePageForPath('/catalogue/watches/'))));
    const collection=[...available,...related].slice(0,7);
    if(collection.length)productPageRoot.insertAdjacentHTML('beforeend','<section class="product-page-related product-page-collection" aria-labelledby="explore-collection-title"><div class="product-related-heading"><h2 id="explore-collection-title">Explore SIR Collection</h2><a href="/catalogue/">View all products ↗</a></div><div class="product-grid product-related-grid" style="--related-columns:7">'+collection.map(other=>cardHtml(other,'(max-width:1400px) 15vw, 190px')).join('')+'</div></section>');
  }
  productPageRoot.removeAttribute('aria-busy');document.title=p.name+' | SIR Lifestyle';
  const canonical=new URL('/product/',location.origin);canonical.searchParams.set('id',p.id);document.querySelector('link[rel="canonical"]').href=canonical.href;
  document.querySelector('meta[property="og:title"]').content=p.name+' | SIR Lifestyle';document.querySelector('meta[property="og:url"]').content=canonical.href;
  syncCartButtons();
}
function openProductSheet(id) {
  const p = byId(id);
  if(!p) return;
  const description = p.description.split('\n').filter(line => !p.features.includes(line.trim())).join('\n').trim();
  const preview=Array.from(description).slice(0,160).join('').replace(/\s+\S*$/,'');
  const descriptionHtml=description.length>240?`<details class="detail-description detail-description-more"><summary><span class="detail-preview">${escapeHtml(preview)}…</span><span class="detail-read-more">Read full description</span><span class="detail-read-less">Show less</span></summary><p>${escapeHtml(description)}</p></details>`:`<p class="detail-description">${escapeHtml(description)}</p>`;
  const priced = p.price != null;
  const saving = priced && p.originalPrice > p.price ? p.originalPrice - p.price : 0;
  const availability = !priced ? 'Price & availability on request' : p.stock > 0 ? 'In stock' : 'Sold out';
  const instagram = escapeHtml(p.sourceUrl || 'https://www.instagram.com/sirlifestyle.bd/');
  const watchPage=cataloguePageForPath('/catalogue/watches/');
  const watchScene=Boolean(watchPage&&categoryMatchesPage(p.category,watchPage));
  const photo=safeImage(p.image);
  const cutout=photo===safeImage('/assets/products/brown-dial-watch.webp')||(photo.startsWith('/assets/optimized/products/polished/')&&categoryKey(p.category)!=='footwear');
  const related=watchScene?products.filter(other=>other.id!==p.id&&categoryMatchesPage(other.category,watchPage)):[];
  for(let i=related.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [related[i],related[j]]=[related[j],related[i]];
  }
  related.splice(7);
  detailDialog.dataset.watchScene=String(watchScene);
  detailDialog.dataset.photograph=String(!cutout);
  detailDialog.dataset.priced=String(priced);
  detailDialog.dataset.longTitle=String(Array.from(p.name).length>80);
  document.querySelector('#product-detail').innerHTML = `
    ${watchScene?'<div class="detail-scene"><a class="detail-brand" href="/" aria-label="SIR Lifestyle home">SIR Lifestyle</a>':''}
    <div class="detail-layout">${galleryHtml(p,true)}
    <div class="detail-copy"><span class="eyebrow">${escapeHtml(categoryLabel(p.category))}</span><h2 id="detail-title" tabindex="-1">${escapeHtml(p.name)}</h2><div class="detail-price-row"><p class="detail-price">${money(p.price)}</p>${saving ? `<s class="detail-original">${money(p.originalPrice)}</s><span class="detail-saving">Save ${money(saving)}</span>` : ''}</div><p class="detail-stock${!priced?' is-unconfirmed':p.stock>0?'':' is-sold-out'}">${availability}</p>${descriptionHtml}<div class="product-finish"><span class="swatch" style="--swatch:${p.swatch}"></span>${escapeHtml(p.finish)}</div><ul class="detail-features">${p.features.map(feature => `<li>${escapeHtml(feature)}</li>`).join('')}</ul><div class="detail-fulfilment"><p><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v11H3zM14 10h4l3 4v3h-7M6 17a2 2 0 1 0 4 0M16 17a2 2 0 1 0 4 0"/></svg><span>Cash on Delivery for confirmed orders</span></p><a href="${instagram}" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/></svg><span>${priced?'Ask about this product':'Confirm price on Instagram'}</span></a></div></div></div>
    <div class="detail-actions">${watchScene?`<a class="detail-enquire" href="${instagram}" target="_blank" rel="noopener noreferrer" aria-label="Ask about ${escapeHtml(p.name)} on Instagram (opens in a new tab)">${priced?'Ask a question':'Ask for price'}<span aria-hidden="true">↗</span></a>`:''}<div class="detail-cart-controls"><div class="detail-quantity" data-quantity-id="${escapeHtml(p.id)}" role="group" aria-label="Quantity in cart" hidden><button type="button" data-quantity-step="-1" aria-label="Decrease quantity of ${escapeHtml(p.name)}">−</button><output aria-label="Quantity in cart for ${escapeHtml(p.name)}" aria-live="polite" aria-atomic="true">0</output><button type="button" data-quantity-step="1" aria-label="Increase quantity of ${escapeHtml(p.name)}">+</button></div><button class="button primary" data-add="${escapeHtml(p.id)}" ${cartLimit(p)===0?'disabled':''}>${cartLimit(p)===0?'Sold out':`Add to cart${priced?`<span class="detail-add-price"> · ${money(p.price)}</span>`:''}`}</button></div>${watchScene?`<p class="detail-purchase-note" data-availability="${availability}" role="status">${availability}</p>`:''}</div>
    ${watchScene?`</div>${related.length?`<section class="detail-more" aria-labelledby="detail-more-title"><div class="detail-more-heading"><h2 id="detail-more-title">More watches.</h2><a href="/catalogue/watches/">View all watches <span aria-hidden="true">↗</span></a></div><div class="product-grid detail-product-grid">${related.map(p=>cardHtml(p,'12vw')).join('')}</div><p class="detail-more-note" role="status"></p></section>`:''}`:''}`;
  if(watchScene){
    const footer=document.querySelector('body > .footer')?.cloneNode(true);
    if(footer){
      footer.classList.add('detail-footer');
      footer.querySelectorAll('[id]').forEach(element=>element.removeAttribute('id'));
      const back=footer.querySelector('a[href="#top"]');
      if(back){const button=document.createElement('button');button.type='button';button.dataset.detailTop='';button.textContent=back.textContent;back.replaceWith(button);}
      document.querySelector('#product-detail').append(footer);
    }
  }
  syncCartButtons();
  detailDialog.scrollTop=0;
  if(detailDialog.open)document.querySelector('#detail-title').focus({preventScroll:true});
  else detailDialog.showModal();
}

function syncCartButtons() {
  document.querySelectorAll('[data-add]').forEach(button=>{
    const item=byId(button.dataset.add);
    if(!item)return;
    if(!addButtonContents.has(button))addButtonContents.set(button,button.innerHTML);
    const quantity=bag[item.id]||0,inCart=quantity>0;
    button.classList.toggle('is-added',inCart);
    button.disabled=!inCart&&cartLimit(item)===0;
    button.title=inCart?'In cart · View cart':button.disabled?'Sold out':'Add to cart';
    button.setAttribute('aria-label',inCart?`View cart: ${item.name}, quantity ${quantity}`:button.disabled?`Sold out: ${item.name}`:`Add ${item.name} to cart`);
    if(inCart){
      button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','bag-dialog');
      if(button.classList.contains('card-add'))button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
      else button.textContent='View cart';
    }else{
      button.removeAttribute('aria-haspopup');button.removeAttribute('aria-controls');
      button.innerHTML=addButtonContents.get(button);
    }
  });
  document.querySelectorAll('[data-quantity-id]').forEach(group=>{
    const id=group.dataset.quantityId,quantity=bag[id]||0;
    group.hidden=quantity===0;
    const output=group.querySelector('output');
    if(output.value!==String(quantity))output.value=String(quantity);
    group.querySelector('[data-quantity-step="-1"]').disabled=quantity===0;
    group.querySelector('[data-quantity-step="1"]').disabled=quantity===0||quantity>=cartLimit(byId(id));
  });
  const purchase=currentProductRoot()?.querySelector('.detail-actions [data-add]'),note=currentProductRoot()?.querySelector('.detail-purchase-note');
  if(note){const quantity=bag[purchase?.dataset.add]||0;note.textContent=note.hasAttribute('data-cart-only')?(quantity?quantity+' in your cart.':''):note.dataset.availability+(quantity?' · '+quantity+' in your cart.':'');}
}

function updateBagUi() {
  const count = Object.values(bag).reduce((sum,n) => sum+n,0);
  document.querySelectorAll('.bag-count').forEach(el => {el.textContent = count;});
  document.querySelector('#bag-heading-count').textContent = `(${count})`;
  document.querySelector('#bag-heading-count').hidden = count === 0;
  document.querySelectorAll('[data-open-bag]').forEach(button => {
    button.setAttribute('aria-label', `Open cart, ${count} item${count === 1 ? '' : 's'}`);
  });
  syncCartButtons();
  window.dispatchEvent(new Event('sir:bag-change'));
}

function saveBag() {
  let saved = true;
  try { localStorage.setItem('sir-lifestyle-bag',JSON.stringify(bag)); } catch { saved = false; }
  updateBagUi();
  return saved;
}

function addToBag(id) {
  if(bag[id]>0){openBag();return;}
  const item=byId(id); if(!cartLimit(item))return;
  if((bag[id] || 0) >= 99) {notify('You have reached the limit of 99 for this product.');return;}
  if((bag[id]||0)>=cartLimit(item)){notify('No more stock available.');return;}
  bag[id] = (bag[id] || 0)+1;
  const saved = saveBag();
  notify(`${byId(id).name} added to your cart${saved ? '' : ' — available this session'}`);
  const purchaseNote=currentProductRoot()?.querySelector(currentProductRoot()?.querySelector('.detail-actions [data-add]')?.dataset.add===id?'.detail-purchase-note':'.detail-more-note');
  if(purchaseNote)purchaseNote.textContent=saved?`${purchaseNote.dataset.availability||item.name} · Added to cart.`:'Added for this visit only. Your browser could not save the cart.';
}

function renderBag() {
  const entries = Object.entries(bag);
  document.querySelector('#bag-items').innerHTML = entries.length ? entries.map(([id,quantity]) => {const p=byId(id);return `<article class="bag-item" data-swipe="cart"><img src="${productImage(p)}"${imageAttrs(p.image,'80px')} class="${productImageClass(p)}" alt="${escapeHtml(p.name)}" style="--product-bg:${p.bg}"><div><div class="bag-item-top"><h3>${escapeHtml(p.name)}</h3><span class="bag-item-price">${money(p.price==null?null:p.price*quantity)}</span></div><p>${escapeHtml(p.finish)}</p>${p.price==null?`<a class="bag-confirm-price" href="${escapeHtml(p.sourceUrl || 'https://www.instagram.com/sirlifestyle.bd/')}" target="_blank" rel="noopener noreferrer">Confirm price on Instagram</a>`:''}<div class="bag-item-controls"><div class="quantity"><button data-decrease="${escapeHtml(id)}" aria-label="Decrease quantity of ${escapeHtml(p.name)}" ${quantity === 1 ? 'disabled' : ''}>−</button><output aria-label="Quantity of ${escapeHtml(p.name)}">${quantity}</output><button data-increase="${escapeHtml(id)}" aria-label="Increase quantity of ${escapeHtml(p.name)}" ${quantity >= cartLimit(p) ? 'disabled' : ''}>+</button></div><button class="remove-item" data-remove="${escapeHtml(id)}" aria-label="Remove ${escapeHtml(p.name)} from cart">Remove</button></div></div><button type="button" class="swipe-remove" data-remove="${escapeHtml(id)}" aria-label="Remove ${escapeHtml(p.name)} from cart" hidden>Remove</button></article>`;}).join('') : '<div class="empty-bag"><p>Your shopping cart is empty!</p><button class="empty-browse" data-continue>Browse products</button></div>';
  const {subtotal,pendingCount} = cartTotals(products,bag);
  const hasPricedItems = entries.some(([id])=>byId(id).price!=null);
  document.querySelector('#bag-summary').innerHTML = `
    <div class="bag-promo-area"><form class="bag-promo" data-promo-form><label class="sr-only" for="bag-promo-code">Promo code</label><input id="bag-promo-code" name="promo" type="text" placeholder="Promo code" maxlength="40" autocomplete="off" value="${escapeHtml(promoCode)}" required aria-describedby="bag-promo-status"><button type="submit">Apply</button></form><p id="bag-promo-status" class="bag-promo-status" role="status"${promoMessage?'':' hidden'}>${escapeHtml(promoMessage)}</p></div>
    <dl class="bag-totals"><div><dt>${pendingCount&&hasPricedItems?'Priced items subtotal':'Subtotal'}</dt><dd>${!entries.length||hasPricedItems?money(subtotal):'To be confirmed'}</dd></div><div class="bag-grand-total"><dt>Total</dt><dd>${pendingCount?'To be confirmed':money(subtotal)}</dd></div></dl>
    ${entries.length?`<div class="bag-footer-actions"><p class="bag-summary-note">${pendingCount?`${pendingCount} item${pendingCount===1?' needs':'s need'} price confirmation before an order can be placed. `:''}Delivery calculated at checkout.</p><a class="button primary bag-checkout" id="payment-checkout" href="/checkout/">Continue to checkout</a><button class="continue-shopping" data-continue>Continue shopping</button></div>`:''}`;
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


const navigationCategories = categories.some(c => categoryKey(c) === 'technology') ? categories : [...categories,'Technology'];
const categoryLinks=navigationCategories.map(c=>`<a href="${escapeHtml(categoryHref(c))}">${escapeHtml(c)}</a>`).join('');
const filterBox=document.querySelector('.filters');
if(filterBox) {
  const shortcuts = [...filterBox.querySelectorAll('a.filter')];
  const filters = [['all',cataloguePage ? 'All listings' : 'All products']];
  if(hasBestSellers) filters.push(['__best','Best sellers']);
  const inlineCategories = cataloguePage ? filterCategories : filterCategories.filter(c => {
    const href = categoryHref(c);
    return (c === activeFilter || href.startsWith(cataloguePath + '?'))
      && !shortcuts.some(link => link.getAttribute('href') === href);
  });
  filters.push(...inlineCategories.map(c => [c,c]));
  filterBox.hidden = Boolean(cataloguePage) && filters.length === 1;
  filterBox.innerHTML = filters.map(([key,label])=>`<button class="filter" data-filter="${escapeHtml(key)}" aria-pressed="false">${escapeHtml(label)}</button>`).join('');
  filterBox.firstElementChild.after(...shortcuts);
}
const categoryScroll=document.querySelector('.category-scroll');
if(categoryScroll&&filterBox){
  const updateCategoryScroll=()=>{
    const reclaimed=categoryScroll.hidden?0:categoryScroll.offsetWidth+8;
    categoryScroll.hidden=!matchMedia('(max-width:900px)').matches||filterBox.scrollWidth<=filterBox.clientWidth+reclaimed+1;
    const atEnd=filterBox.scrollLeft+filterBox.clientWidth>=filterBox.scrollWidth-2;
    categoryScroll.textContent=atEnd?'←':'→';
    categoryScroll.setAttribute('aria-label',atEnd?'Show first categories':'Show more categories');
  };
  categoryScroll.addEventListener('click',()=>{
    const atEnd=filterBox.scrollLeft+filterBox.clientWidth>=filterBox.scrollWidth-2;
    filterBox.scrollTo({left:atEnd?0:filterBox.scrollLeft+filterBox.clientWidth*.8,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  });
  filterBox.addEventListener('scroll',updateCategoryScroll,{passive:true});
  const observer=new ResizeObserver(updateCategoryScroll);observer.observe(filterBox);
  pageSession.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  updateCategoryScroll();
}
document.querySelectorAll('[aria-label="Footer categories"]').forEach(n=>n.innerHTML='<h2>Shop categories</h2>'+categoryLinks);
document.querySelector('#mobile-nav').innerHTML='<a href="/catalogue/">All products</a>'+categoryLinks+'<a href="/orders/">My orders</a><a href="/merchant-portal/">Merchant portal</a>';
const catGrid=document.querySelector('.category-grid');
if(catGrid){
  const groups=new Map();
  for(const product of products){
    const key=categoryKey(product.category);
    const group=groups.get(key);
    if(group)group.count+=1;
    else groups.set(key,{product,count:1});
  }
  const homeNames=homepageCategoryNames(products,categoryRows);
  catGrid.id='home-categories';
  catGrid.innerHTML=homeNames.map((name,index)=>{
    const group=groups.get(categoryKey(name));
    const image=categoryCovers.get(categoryKey(name))||safeImage(group?.product.image);
    const count=new Intl.NumberFormat('en-BD').format(group?.count||0);
    return `<a class="category-tile" href="${escapeHtml(categoryHref(name))}"${index>=4?' data-category-extra hidden':''}>${image!=='/assets/sir-mark.webp'?`<img class="category-photo" src="${escapeHtml(image)}"${imageAttrs(image,'(max-width:900px) 45vw, 300px')} alt="" width="720" height="540" loading="lazy">`:''}<span class="category-caption"><span class="category-name">${escapeHtml(name)}</span><small>${count} ${group?.count===1?'listing':'listings'}</small></span><span class="category-arrow" aria-hidden="true"></span></a>`;
  }).join('');
  if(homeNames.length>4){
    const reveal=document.createElement('button');
    reveal.type='button';reveal.className='category-reveal';
    reveal.setAttribute('aria-controls',catGrid.id);reveal.setAttribute('aria-expanded','false');
    reveal.innerHTML='<span>Reveal more</span><span class="category-reveal-arrow" aria-hidden="true"></span>';
    reveal.addEventListener('click',()=>{
      const expanded=reveal.getAttribute('aria-expanded')!=='true';
      reveal.setAttribute('aria-expanded',String(expanded));
      reveal.querySelector('span').textContent=expanded?'Show less':'Reveal more';
      catGrid.querySelectorAll('[data-category-extra]').forEach(tile=>{tile.hidden=!expanded;});
    });
    catGrid.after(reveal);
  }
  // A failed photograph must never remove the category's name or destination.
  catGrid.querySelectorAll('.category-photo').forEach(image=>image.addEventListener('error',()=>{image.hidden=true;},{once:true}));
  catGrid.removeAttribute('aria-busy');
  if(!homeNames.length)catGrid.innerHTML='<p class="category-empty-state">No categories yet. <a href="/catalogue/">Browse the catalogue</a></p>';
}

const hero = document.querySelector('#home-hero-feature');
if(hero) {
  const watches = products.filter(product => categoryKey(product.category) === 'watches');
  const featured = ['ig-DZiXOqnT17l','ig-DZN-xsFTWea','ig-DZT0bt0E-6P']
    .map(id => watches.find(product => product.id === id)).filter(Boolean);
    const product = featured[0] || watches[0];
    hero.hidden = !product;
    hero.disabled = !product;
    hero.removeAttribute('aria-busy');
    hero.closest('.home-hero').classList.toggle('is-empty',!product);
    if(product) {
      hero.dataset.product = product.id;
      hero.setAttribute('aria-label','View '+product.name);
      hero.innerHTML = '<span class="home-hero-ring" aria-hidden="true"></span><img src="'+productImage(product)+'"'+imageAttrs(product.image,'(max-width:700px) 320px, (max-width:1100px) 45vw, 600px')+' width="1000" height="1000" alt="" fetchpriority="high">';
      hero.addEventListener('click',()=>openProduct(product.id),{signal:pageSession.signal});
    }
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
  newGrid.innerHTML = list.map(p=>cardHtml(p)).join('');
  syncCartButtons();
  const all = document.querySelector('#browse-all');
  if(all) all.textContent = `Browse all ${plural(products.length,'product')}`;
}
newGrid?.addEventListener('click',event => {
  const add = event.target.closest('[data-add]');
  if(add) {addToBag(add.dataset.add);return;}
  const item = event.target.closest('[data-product]');
  if(item) openProduct(item.dataset.product);
});

searchInput.addEventListener('input',renderProducts);
const resetSearch = document.querySelector('#reset-search');
if(cataloguePage && !pageProducts.length) {
  document.querySelector('.collection-toolbar').hidden = true;
  document.querySelector('.catalogue-tools').hidden = true;
  document.querySelector('.catalog-note').hidden = true;
  document.querySelector('#no-results p').hidden = true;
  resetSearch.textContent = cataloguePage.parent ? 'Browse technology' : 'View all products';
}
resetSearch?.addEventListener('click',() => {
  if(cataloguePage && !pageProducts.length) {
    const href = cataloguePage.parent?.path || cataloguePath;
    window.__softNav ? window.__softNav(href) : location.assign(href);
    return;
  }
  searchInput.value='';
  Object.assign(extra,{lo:null,hi:null,inStock:false,soldOut:false,onSale:false});
  setFilter('all');
  searchInput.focus();
});
grid?.addEventListener('click',event => {const add=event.target.closest('[data-add]');if(add) {addToBag(add.dataset.add);return;} const button=event.target.closest('[data-product]');if(button) openProduct(button.dataset.product);});
document.querySelectorAll('[data-open-bag]').forEach(button => button.addEventListener('click',openBag));
document.querySelector('[data-close-product]').addEventListener('click',() => detailDialog.close());
document.querySelector('[data-close-bag]').addEventListener('click',() => bagDialog.close());
for(const root of [detailRoot,productPageRoot].filter(Boolean))root.addEventListener('click',event => {
  const quantityButton=event.target.closest('[data-quantity-step]');
  if(quantityButton){
    const id=quantityButton.closest('[data-quantity-id]').dataset.quantityId,step=Number(quantityButton.dataset.quantityStep);
    if(!bag[id]||![-1,1].includes(step))return;
    const quantity=Math.max(0,Math.min(cartLimit(byId(id)),bag[id]+step));
    if(quantity)bag[id]=quantity;else delete bag[id];
    const saved=saveBag();
    if(!quantity)notify(`${byId(id).name} removed from your cart${saved?'':' — for this visit only'}`);
    else if(!saved)notify('Quantity updated for this visit only. Your browser could not save the cart.');
    if(!quantity||quantityButton.disabled)root.querySelector('.detail-actions [data-add]').focus({preventScroll:true});
    return;
  }
  const product=event.target.closest('[data-product]');if(product){openProduct(product.dataset.product);return;}
  const button=event.target.closest('[data-add]');if(button){addToBag(button.dataset.add);return;}
  if(event.target.closest('[data-open-bag]')){openBag();return;}
  if(event.target.closest('[data-detail-top]')){detailDialog.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;}
  const link=event.target.closest('a[href]');if(link?.origin===location.origin&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey)detailDialog.close();
});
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
const searchHeader = document.querySelector('.header');
const searchTriggers = document.querySelectorAll('[data-focus-search]');
function closeSearch() {
  searchHeader.classList.remove('search-open');
  searchTriggers.forEach(button => button.setAttribute('aria-expanded','false'));
}
searchTriggers.forEach(button => button.addEventListener('click', () => {
  closeMenu();
  if(matchMedia('(max-width:700px)').matches && searchHeader.classList.contains('search-open')) {
    closeSearch();button.focus();return;
  }
  searchHeader.classList.add('search-open');
  searchHeader.classList.remove('is-compact');
  searchTriggers.forEach(trigger => trigger.setAttribute('aria-expanded','true'));
  searchInput.focus({preventScroll:true});
}));
searchInput.addEventListener('keydown',event => {
  if(event.key==='Escape') {closeSearch();document.querySelector('.header-search-trigger')?.focus();}
});
document.addEventListener('keydown',event => {if(event.key==='Escape' && !mobileNav.hidden){closeMenu();menuButton.focus();}},{signal:window.__page.signal});
window.addEventListener('pageshow',event => {if(event.persisted) {readBag();saveBag();if(bagDialog.open) renderBag();}},{signal:window.__page.signal});
window.addEventListener('storage',event=>{if(event.key==='sir-lifestyle-bag'||event.key===null){readBag();updateBagUi();if(bagDialog.open)renderBag();}},{signal:pageSession.signal});
document.querySelector('#product-sort')?.addEventListener('change',renderProducts);
document.querySelector('#search-form').addEventListener('submit',event => {event.preventDefault();searchInput.blur();closeSearch();if(!grid){const to=catalogueUrl('all',searchInput.value.trim());window.__softNav?window.__softNav(to):location.assign(to);return;}setFilter('all');document.querySelector('#shop').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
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
  const status = document.querySelector('#slideshow-status');
  const groups = Array.from({length:Math.ceil(products.length / 3)},(_,page) => Array.from({length:3},(_,slot) => products[(page * 3 + slot) % products.length]));
  let groupIndex = 0;
  let inView = false;
  let focused = false;
  let touching = false;
  let rotationTimer;
  productCarousel.tabIndex = 0;
  productCarousel.setAttribute('aria-describedby','slideshow-status');
  status.textContent = 'Products change every three seconds. Focus this slideshow to pause. Use the left and right arrow keys or swipe to change products.';
  // Reduced motion removes the visual transition in CSS; it does not disable
  // the requested automatic rotation or leave a non-working control behind.
  function scheduleRotation() {
    clearTimeout(rotationTimer);
    if(focused || touching || !inView || document.hidden || groups.length < 2 || pageSession.signal.aborted) return;
    rotationTimer = setTimeout(() => {
      if(!detailDialog.open && !bagDialog.open) showGroup(groupIndex + 1);
      else scheduleRotation();
    },3000);
  }
  function groupLayer(index){
    const group=groups[(index+groups.length)%groups.length];
    const layer=document.createElement('div');
    layer.className='spotlight-set';layer.setAttribute('role','group');layer.setAttribute('aria-roledescription','slide');
    layer.setAttribute('aria-label','Product group '+((index+groups.length)%groups.length+1)+' of '+groups.length);
    layer.innerHTML=group.map((p,slot) => `<button type="button" class="spotlight-card${p.image ? ' has-photo' : ''}" data-product="${escapeHtml(p.id)}" aria-label="View ${escapeHtml(p.name)}" style="--card-color:${p.bg};--card-delay:${slot * 70}ms"><img src="${productImage(p)}"${imageAttrs(p.image,'(min-width:1600px) 500px, (max-width:900px) 30vw, 400px')} alt="" width="480" height="480" draggable="false"><span class="spotlight-name" aria-hidden="true">${escapeHtml(p.name)}</span></button>`).join('');
    return layer;
  }
  function showGroup(index,manual = false,settled = false) {
    groupIndex = (index + groups.length) % groups.length;
    stage.querySelectorAll('.is-leaving').forEach(layer => layer.remove());
    const outgoing = stage.querySelector('.spotlight-set');
    if(outgoing && settled)outgoing.remove();
    else if(outgoing) {
      outgoing.classList.add('is-leaving');
      outgoing.setAttribute('aria-hidden','true');
      outgoing.inert = true;
      setTimeout(() => outgoing.remove(),650);
    }
    const group = groups[groupIndex];
    const layer=groupLayer(groupIndex);
    if(settled)layer.classList.add('is-swipe-settled');
    stage.append(layer);
    if(manual) status.textContent = group.map(p=>p.name).join(', ')+'. Focus this slideshow to pause.';
    groups[(groupIndex + 1) % groups.length].forEach(p => {const image = new Image();image.sizes='(min-width:1600px) 500px, (max-width:900px) 30vw, 400px';image.srcset=imageSrcSet(p.image);image.src = productImage(p);});
    scheduleRotation();
  }
  productCarousel.addEventListener('focusin',event => {focused=event.target.matches(':focus-visible');scheduleRotation();});
  productCarousel.addEventListener('focusout',() => requestAnimationFrame(() => {focused=productCarousel.contains(document.activeElement) && document.activeElement.matches(':focus-visible');scheduleRotation();}));
  productCarousel.addEventListener('keydown',event => {
    if(event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const card=event.target.closest('.spotlight-card');
    const slot=card?Array.from(card.parentElement.children).indexOf(card):-1;
    showGroup(groupIndex + (event.key === 'ArrowLeft' ? -1 : 1),true);
    if(slot>=0)stage.querySelector('.spotlight-set:not(.is-leaving)').children[slot].focus({preventScroll:true});
  });
  stage.addEventListener('click',event => {
    const button=event.target.closest('button[data-product]');
    if(button && !button.closest('.is-leaving')) openProduct(button.dataset.product);
  });
  if(groups.length>1)mountPhotoSwipes(stage,{
    selector:'#spotlight-stage',
    getLayer:()=>{const layer=stage.querySelector('.spotlight-set:not(.is-leaving)');layer?.classList.add('is-swipe-settled');return layer;},
    createNeighbor:(_,shift)=>groupLayer(groupIndex+shift),
    commit:(_,direction)=>showGroup(groupIndex+direction,true,true),
    hold:value=>{touching=value;scheduleRotation();}
  },pageSession.signal);
  document.addEventListener('visibilitychange',scheduleRotation,{signal:pageSession.signal});
  pageSession.signal.addEventListener('abort',() => clearTimeout(rotationTimer),{once:true});
  if('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      inView=entries[0].isIntersecting && entries[0].intersectionRatio >= .1;
      scheduleRotation();
    },{threshold:[0,.1]});
    observer.observe(stage);
    pageSession.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  } else inView=true;
  showGroup(0);
}


function updateProductViewport(){
  if(productPageRoot)renderProductPage(initialParams.get('id'));
  else if(desktopProduct.matches&&detailDialog.open){const id=detailDialog.querySelector('.detail-actions [data-add]')?.dataset.add;detailDialog.close();if(id)openProduct(id);}
}
desktopProduct.addEventListener('change',updateProductViewport,{signal:pageSession.signal});
updateProductViewport();
if(grid&&initialParams.get('product'))openProduct(initialParams.get('product'));
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-gallery-index]');if(!button)return;
  const gallery=button.closest('[data-gallery-id]'),p=byId(gallery.dataset.galleryId),photos=productPhotos(p),index=Number(button.dataset.galleryIndex);
  if(!Number.isInteger(index)||index<0||index>=photos.length)return;
  const image=gallery.querySelector('[data-gallery-main]');image.src=safeImage(photos[index]);image.srcset=imageSrcSet(photos[index]);
  gallery.querySelectorAll('[data-gallery-index]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
},{signal:pageSession.signal});
// Warm just the adjacent full-size photos after the visible one has loaded.
document.addEventListener('load',event=>{
  const image=event.target;if(!image.matches?.('[data-gallery-main]'))return;
  const gallery=image.closest('[data-gallery-id]'),photos=productPhotos(byId(gallery.dataset.galleryId));
  if(photos.length<2)return;
  const index=Number(gallery.querySelector('[aria-pressed="true"]').dataset.galleryIndex);
  new Set([photos[(index+1)%photos.length],photos[(index-1+photos.length)%photos.length]]).forEach(photo=>{
    const preload=new Image();preload.fetchPriority='low';preload.sizes=image.sizes;preload.srcset=imageSrcSet(photo);preload.src=safeImage(photo);
  });
},{capture:true,signal:pageSession.signal});
mountPhotoSwipes(document,{
  selector:'[data-swipe="gallery"]',
  getLayer:surface=>surface.querySelector('[data-gallery-main]'),
  createNeighbor:(surface,shift)=>{
    const gallery=surface.closest('[data-gallery-id]'),photos=productPhotos(byId(gallery.dataset.galleryId));
    const current=Number(gallery.querySelector('[aria-pressed="true"]').dataset.galleryIndex);
    const photo=photos[(current+shift+photos.length)%photos.length];
    const image=surface.querySelector('[data-gallery-main]').cloneNode();image.removeAttribute('data-gallery-main');
    image.src=safeImage(photo);image.srcset=imageSrcSet(photo);return image;
  },
  commit:(surface,direction)=>{
    const buttons=[...surface.closest('[data-gallery-id]').querySelectorAll('[data-gallery-index]')];
    const current=buttons.findIndex(button=>button.getAttribute('aria-pressed')==='true');
    buttons[(current+direction+buttons.length)%buttons.length]?.click();
  }
},pageSession.signal);
mountCartSwipes(document,pageSession.signal);
if(location.hash === '#cart') openBag();
}
if(!new URL(import.meta.url).searchParams.has('prepare'))mountShop();
