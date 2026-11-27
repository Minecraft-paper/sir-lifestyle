import {loadCatalogue,escapeHtml,safeImage} from '/catalogue-data.js';
import {cartLimit,cartTotals} from '/cart-model.js';
const products = await loadCatalogue();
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
let activeFilter = grid && products.some(product => product.category === requestedCategory) ? requestedCategory : 'all';
if(grid) searchInput.value = initialParams.get('q') || '';
let toastTimer;
let bag = {};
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
  else location.assign(cataloguePath);
}

function notify(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'),3000);
}

function renderProducts() {
  if(!grid) return;
  const query = searchInput.value.trim().toLowerCase();
  const visible = products.filter(p => (activeFilter === 'all' || p.category === activeFilter) && `${escapeHtml(p.name)} ${escapeHtml(categoryLabel(p.category))} ${escapeHtml(p.finish)} ${escapeHtml(p.description)}`.toLowerCase().includes(query));
  const sorting = document.querySelector('#product-sort').value;
  if(sorting === 'price-low') visible.sort((a,b) => (a.price??Infinity)-(b.price??Infinity));
  if(sorting === 'price-high') visible.sort((a,b) => (b.price??-Infinity)-(a.price??-Infinity));
  grid.innerHTML = visible.map(p => `<article class="product-card"><button class="product-open" data-product="${escapeHtml(p.id)}" aria-label="View ${escapeHtml(p.name)}, ${money(p.price)}"><div class="product-image"><img src="${productImage(p)}" class="${productImageClass(p)}" alt="${escapeHtml(p.name)} in ${escapeHtml(p.finish)}" loading="lazy" width="480" height="480"></div><div class="product-caption"><span class="product-category">${escapeHtml(categoryLabel(p.category))}</span><h3>${escapeHtml(p.name)}</h3><div class="product-finish"><span class="swatch" style="--swatch:${p.swatch}"></span>${escapeHtml(p.finish)}</div><span class="product-price">${money(p.price)}</span></div></button><div class="product-actions"><button class="card-details" data-product="${escapeHtml(p.id)}" aria-label="Details for ${escapeHtml(p.name)}">Details</button><button class="card-add" data-add="${escapeHtml(p.id)}" ${cartLimit(p)===0?'disabled':''} aria-label="Add ${escapeHtml(p.name)} to cart">${cartLimit(p)===0?'Sold out':'Add to cart'}</button>${p.price==null?`<a class="card-enquire" href="${escapeHtml(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">Confirm price</a>`:''}</div></article>`).join('');
  document.querySelector('#results-count').textContent = `${visible.length} product${visible.length === 1 ? '' : 's'}`;
  document.querySelector('#no-results').hidden = visible.length > 0;
  const currentUrl = catalogueUrl(activeFilter,searchInput.value.trim());
  if(location.pathname + location.search !== currentUrl) history.replaceState(null,'',currentUrl);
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
  document.querySelectorAll('[data-open-bag]').forEach(button => {
    button.setAttribute('aria-label', `Open cart, ${count} item${count === 1 ? '' : 's'}`);
  });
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
  document.querySelector('#bag-items').innerHTML = entries.length ? entries.map(([id,quantity]) => {const p=byId(id);return `<article class="bag-item"><img src="${productImage(p)}" class="${productImageClass(p)}" alt="${escapeHtml(p.name)}" style="--product-bg:${p.bg}"><div><div class="bag-item-top"><h3>${escapeHtml(p.name)}</h3><span class="bag-item-price">${money(p.price==null?null:p.price*quantity)}</span></div><p>${escapeHtml(p.finish)}</p>${p.price==null?'<p class="bag-price-pending">Price &amp; availability to be confirmed</p>':''}<div class="bag-item-controls"><div class="quantity"><button data-decrease="${escapeHtml(id)}" aria-label="Decrease quantity of ${escapeHtml(p.name)}" ${quantity === 1 ? 'disabled' : ''}>−</button><output aria-label="Quantity of ${escapeHtml(p.name)}">${quantity}</output><button data-increase="${escapeHtml(id)}" aria-label="Increase quantity of ${escapeHtml(p.name)}" ${quantity >= cartLimit(p) ? 'disabled' : ''}>+</button></div><button class="remove-item" data-remove="${escapeHtml(id)}" aria-label="Remove ${escapeHtml(p.name)} from cart">Remove</button></div></div></article>`;}).join('') : '<div class="empty-bag"><h3>Your cart is empty</h3><p>Browse our watches, footwear, perfumes and accessories.</p><button class="button primary" data-continue>Browse products</button></div>';
  const {subtotal,pendingCount} = cartTotals(products,bag);
  const hasPricedItems = entries.some(([id])=>byId(id).price!=null);
  document.querySelector('#bag-summary').innerHTML = entries.length ? `<div class="bag-subtotal"><span>${pendingCount&&hasPricedItems?'Priced items subtotal':'Subtotal'}</span><span>${hasPricedItems?money(subtotal):'To be confirmed'}</span></div>${pendingCount?`<p class="bag-price-confirmation">${pendingCount} item${pendingCount===1?' needs':'s need'} price and availability confirmation before ordering.</p>`:''}<p class="bag-total-caption">BDT · Delivery charges are confirmed with the shop.</p><section class="payment-methods" aria-labelledby="payment-title"><div class="payment-heading"><h3 id="payment-title">Payment methods</h3><span class="payment-status">Coming soon</span></div><div class="payment-options"><div class="payment-option"><span class="payment-brand bkash">bKash</span><span>Mobile wallet</span></div><div class="payment-option"><span class="payment-brand nagad">Nagad</span><span>Mobile wallet</span></div><div class="payment-option"><span class="payment-brand card"><svg viewBox="0 0 24 18" fill="none" aria-hidden="true"><rect x="1" y="1" width="22" height="16" rx="3" stroke="currentColor" stroke-width="1.6"/><path d="M1 6h22M5 12h5" stroke="currentColor" stroke-width="1.6"/></svg>Card</span><span>Debit / credit</span></div></div><p class="payment-availability" id="payment-availability">Online payments are not available yet. Your cart is saved for later.</p></section><button class="button primary bag-checkout" id="payment-checkout" disabled aria-describedby="payment-availability">Online checkout coming soon</button><button class="continue-shopping" data-continue>Continue shopping</button>` : '';
}

function openBag() { if(detailDialog.open) detailDialog.close();renderBag();bagDialog.showModal(); }


const categories=[...new Set(products.map(p=>p.category).filter(Boolean))];
const categoryLinks=categories.map(c=>`<a href="${escapeHtml(catalogueUrl(c))}">${escapeHtml(c)}</a>`).join('');
document.querySelector('.filters')?.replaceChildren();
const filterBox=document.querySelector('.filters');
if(filterBox)filterBox.innerHTML=[['all','All products'],...categories.map(c=>[c,c])].map(([key,label])=>`<button class="filter" data-filter="${escapeHtml(key)}" aria-pressed="false">${escapeHtml(label)}</button>`).join('');
document.querySelectorAll('[aria-label="Footer categories"]').forEach(n=>n.innerHTML='<h2>Shop categories</h2>'+categoryLinks);
document.querySelector('#mobile-nav').innerHTML='<a href="/catalogue/">All products</a>'+categoryLinks+'<a href="/merchant-portal/">Merchant portal</a><a href="/#shopping-help">Shopping help</a>';
const catGrid=document.querySelector('.category-grid');
if(catGrid)catGrid.innerHTML=categories.map(c=>{const p=products.find(p=>p.category===c),n=products.filter(p=>p.category===c).length;return `<a href="${escapeHtml(catalogueUrl(c))}"><img src="${productImage(p)}" alt=""><span>${escapeHtml(c)}<small>${n} ${n===1?'listing':'listings'}</small></span></a>`;}).join('');
const hero=document.querySelector('.hero-feature');
if(hero&&products.length){const p=products.find(p=>p.category==='Watches')||products[0];hero.dataset.product=p.id;hero.setAttribute('aria-label','View '+p.name);hero.innerHTML=`<span class="feature-art"><img class="catalog-artwork" src="${productImage(p)}" alt="${escapeHtml(p.name)}"></span><span class="feature-caption"><span class="eyebrow">${escapeHtml(p.category)}</span><span class="feature-name">${escapeHtml(p.name)}</span><span class="feature-price">${money(p.price)}</span></span><span class="feature-tag">Discover</span>`;}

document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click',() => setFilter(button.dataset.filter)));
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
document.addEventListener('keydown',event => {if(event.key==='Escape' && !mobileNav.hidden){closeMenu();menuButton.focus();}});
window.addEventListener('pageshow',event => {if(event.persisted) {readBag();saveBag();if(bagDialog.open) renderBag();}});
document.querySelector('#product-sort')?.addEventListener('change',renderProducts);
document.querySelector('#search-form').addEventListener('submit',event => {event.preventDefault();if(!grid){location.assign(catalogueUrl('all',searchInput.value.trim()));return;}setFilter('all');document.querySelector('#shop').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
document.querySelector('#year').textContent = new Date().getFullYear();
if(grid) setFilter(activeFilter);
else {
  const redirectLegacyShop = () => {if(location.hash === '#shop') location.replace(cataloguePath);};
  window.addEventListener('hashchange',redirectLegacyShop);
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

  indicators.innerHTML = groups.map((group,index) => `<button class="slideshow-indicator" type="button" data-slide="${index}" aria-label="Show product group ${index + 1} of ${groups.length}: ${group.map(p => escapeHtml(p.name)).join(', ')}" aria-controls="spotlight-stage"><span aria-hidden="true"></span></button>`).join('');
  const dots = [...indicators.children];

  function scheduleRotation() {
    clearInterval(rotationTimer);
    if(keyboardFocus || !inView || document.hidden || groups.length < 2) return;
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
      setTimeout(() => outgoing.remove(),900);
    }
    const group = groups[groupIndex];
    stage.insertAdjacentHTML('beforeend',`<div class="spotlight-set" role="group" aria-roledescription="slide" aria-label="Product group ${groupIndex + 1} of ${groups.length}" aria-hidden="false">${group.map((p,slot) => `<div class="spotlight-card${p.image ? ' has-photo' : ''}" style="--card-color:${p.bg};--card-delay:${slot * 70}ms"><img src="${productImage(p)}" alt="${escapeHtml(p.name)}" width="480" height="480" draggable="false"><span class="spotlight-name" aria-hidden="true">${escapeHtml(p.name)}</span></div>`).join('')}</div>`);
    dots.forEach((dot,i) => dot.setAttribute('aria-current',String(i === groupIndex)));
    if(manual) status.textContent = `${group.map(p => p.name).join(', ')}. Product group ${groupIndex + 1} of ${groups.length}.`;
    groups[(groupIndex + 1) % groups.length].forEach(p => {const image = new Image();image.src = productImage(p);});
    scheduleRotation();
  }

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
    if(Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) showGroup(groupIndex + (dx < 0 ? 1 : -1),true);
  });
  stage.addEventListener('pointercancel',() => {touchStart = null;});
  document.addEventListener('visibilitychange',scheduleRotation);
  if('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting && entries[0].intersectionRatio >= .2;
      scheduleRotation();
    },{threshold:[0,.2]});
    observer.observe(productCarousel);
  } else inView = true;
  showGroup(0);
}
