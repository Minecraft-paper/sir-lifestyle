// Switch between shop pages without reloading, like the original shop: the header stays exactly where
// it is and only the page underneath changes, with a soft cross-fade. Direct visits and refreshes
// still load normally, and anything unusual falls back to a normal page load.

import { cataloguePageForPath } from '/catalogue-routes.js';

const SOFT_PATH = /^\/(?:|catalogue\/|product\/|orders\/|checkout\/)$/;
window.__page ??= new AbortController();
let navCount = 0, loading = null;
let keyboardNavigation=false;
document.addEventListener('keydown',()=>{keyboardNavigation=true;},{capture:true});
document.addEventListener('pointerdown',()=>{keyboardNavigation=false;},{capture:true});
const pages = new Map(); // address -> page text being fetched (kept briefly so a click reuses it)
let pageStyles = [...document.querySelectorAll('link[rel="stylesheet"]')];
const styleLoads = new WeakMap();

function fetchPage(url) {
  const key = url.pathname; // the catalogue page is the same file for every filter and search
  const hit = pages.get(key);
  if(hit && Date.now() - hit.at < 120000) return hit.text;
  const text = fetch(key,{headers:{Accept:'text/html'}}).then(r => {if(!r.ok) throw new Error(String(r.status));return r.text();});
  pages.set(key,{at:Date.now(),text});
  text.catch(() => pages.delete(key));
  return text;
}

function softUrl(href) {
  let url;
  try {url = new URL(href,location.href);} catch {return null;}
  if(url.origin !== location.origin || (!SOFT_PATH.test(url.pathname) && !cataloguePageForPath(url.pathname))) return null;
  return url;
}

async function navigate(href,{push = true,replace = false} = {}) {
  const url = softUrl(href);
  if(!url) {location.assign(href);return;}
  if(push && !replace && url.href===location.href){loading=null;scrollTo({top:0,behavior:'instant'});return;}
  const token = loading = {};
  let doc;
  try {
    doc = new DOMParser().parseFromString(await fetchPage(url),'text/html');
  } catch {if(token === loading)location.assign(url.href);return;}
  if(token !== loading) return; // a newer click won
  doc.querySelector('#intro')?.remove(); // ordinary soft navigation opens directly

  // Load page styles in their final position without restyling the page still on screen.
  const hrefs = [...doc.querySelectorAll('link[rel="stylesheet"]')].map(link=>link.getAttribute('href'));
  const findStyle = href=>document.querySelector(`link[rel="stylesheet"][href="${CSS.escape(href)}"]`);
  let nextStyles;
  try {
    nextStyles = await Promise.all(hrefs.map((href,index)=>{
      let link=findStyle(href);
      if(link)return styleLoads.get(link)||link;
      link=Object.assign(document.createElement('link'),{rel:'stylesheet',href,media:'not all'});
      const ready=new Promise((resolve,reject)=>{
        link.onload=()=>resolve(link);
        link.onerror=()=>{link.remove();reject(new Error('Page styles unavailable'));};
      });
      styleLoads.set(link,ready);
      const anchor=hrefs.slice(index+1).map(findStyle).find(Boolean);
      document.head.insertBefore(link,anchor||null);
      return ready;
    }));
  } catch {if(token===loading)location.assign(url.href);return;}
  if(token !== loading) return;
  const scripts = [...doc.querySelectorAll('script[type="module"][src]')].map(s => s.getAttribute('src')).filter(src => !src.startsWith('/nav.js'));
  let shop;
  try {
    const src=scripts.find(src=>new URL(src,location.href).pathname==='/app.js');
    if(src){
      const module=await import(src+(src.includes('?')?'&':'?')+'prepare=1');
      const data=await module.prepareShop().catch(error=>({error}));
      shop={src,module,data};
    }
  }catch{if(token === loading)location.assign(url.href);return;}
  if(token !== loading)return;

  const swap = () => {
    window.__page.abort();
    for(const link of pageStyles) if(!nextStyles.includes(link)) link.remove();
    // Moving a loaded stylesheet can briefly unload every shared rule in Chromium.
    for(const link of nextStyles)if(link.media==='not all')link.media='';
    pageStyles = nextStyles;
    document.documentElement.classList.add('soft-nav');
    window.__page = new AbortController();
    document.querySelectorAll('dialog[open]').forEach(d => d.close());

    // keep the parts the scripts add to the header and phone bar, so nothing changes size
    const account = document.querySelector('.header-actions .account');
    const dockAccount = document.querySelector('.mobile-dock .dock-account');
    const counts = document.querySelector('.bag-count')?.textContent;
    const fromTab = document.querySelector('.header-links .current, .header-links [aria-current="page"]')?.getAttribute('href');

    document.title = doc.title;
    for(const selector of ['link[rel="canonical"]','meta[name="description"]','meta[name="robots"]','meta[property^="og:"]','meta[name^="twitter:"]','#site-schema']){
      document.head.querySelectorAll(selector).forEach(node=>node.remove());
      doc.head.querySelectorAll(selector).forEach(node=>document.head.append(document.importNode(node,true)));
    }
    document.body.className = doc.body.className;
    document.body.replaceChildren(...[...doc.body.childNodes].map(node => document.importNode(node,true)));

    if(account) document.querySelector('.header-actions')?.prepend(account);
    const dock = document.querySelector('.mobile-dock');
    if(dockAccount && dock) {dock.insertBefore(dockAccount,dock.querySelector('[data-open-bag]'));dock.classList.add('has-account');}
    if(counts != null) document.querySelectorAll('.bag-count').forEach(el => {el.textContent = counts;});

    // the tab underline: the old tab's line shrinks away as the new tab's line draws in
    const links = [...document.querySelectorAll('.header-links a')];
    const toTab = links.find(a => a.classList.contains('current') || a.getAttribute('aria-current') === 'page');
    if(toTab && toTab.getAttribute('href') !== fromTab) {
      const from = links.find(a => a.getAttribute('href') === fromTab);
      toTab.classList.add('tab-in');
      from?.classList.add('tab-out');
      void toTab.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => {toTab.classList.remove('tab-in');from?.classList.remove('tab-out');}));
    }

    // like the original shop: the new page settles in softly underneath the header
    document.documentElement.classList.toggle('keyboard-navigation',keyboardNavigation);
    document.querySelector('main')?.classList.add('m-page');

    if(replace) history.replaceState({soft:true},'',url.href);
    else if(push) history.pushState({soft:true},'',url.href);
    if(url.hash) document.querySelector(url.hash)?.scrollIntoView();
    else scrollTo({top:0,behavior:'instant'});

    navCount += 1;
    for(const src of scripts){
      if(src===shop?.src)shop.module.mountShop(shop.data);
      else import(src + (src.includes('?') ? '&' : '?') + 'nav=' + navCount);
    }
  };

  swap();
}

window.__softNav = (href,options) => navigate(href,options);
history.replaceState({soft:true,...history.state},'',location.href);

document.addEventListener('click',event => {
  if(event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href]');
  if(!link || link.target || link.hasAttribute('download')) return;
  const url = softUrl(link.href);
  if(!url) return;
  if(link.matches('.wordmark,.detail-brand') && url.pathname === '/') {
    event.preventDefault();
    if(url.href === location.href)location.reload();
    else location.assign(url.href);
    return;
  }
  // a link to a spot on the same page scrolls as usual
  if(url.pathname === location.pathname && url.search === location.search && url.hash) return;
  event.preventDefault();
  navigate(url.href);
});

// get the next page ready while the pointer is on its link
const warm = event => {const link = event.target.closest?.('a[href]');const url = link && !link.target && softUrl(link.href);if(url && url.pathname !== location.pathname) fetchPage(url);};
document.addEventListener('pointerover',warm,{passive:true});
document.addEventListener('touchstart',warm,{passive:true});
document.addEventListener('focusin',warm);

addEventListener('popstate',() => {if(softUrl(location.href)) navigate(location.href,{push:false});});

// once the page is idle, get the other shop pages ready so switching tabs is instant, as in the original
const warmAll = () => ['/','/catalogue/','/orders/','/checkout/'].forEach(path => {if(path !== location.pathname) fetchPage(new URL(path,location.href));});
if(!navigator.connection?.saveData) (window.requestIdleCallback || (fn => setTimeout(fn,1500)))(warmAll,{timeout:3000});
