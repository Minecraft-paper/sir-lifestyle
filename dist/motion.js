window.__page ??= new AbortController();
const pageSignal = window.__page.signal;
// Scroll reveal and the cart-count pop. Visual only: no shop behaviour lives here.
// Sections and cards rise into place once as they come into view; anything already scrolled past
// (a jump to the bottom of the page) is shown at once, so nothing is ever left invisible.

const TARGETS = [
  '.compact-heading', '.section-heading', '.spotlight-heading',
  '.category-grid > a', '.product-grid > .product-card', '.spotlight-banner',
  '.help-grid > details', '.brand-band .container > *', '.promise-row > div',
  '.new-more', '.orders-group > h2', '.order-card', '.orders-empty', '.footer-top > *',
].join(',');

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

if(!calm && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('motion-ready');
  const pending = new Set();
  const show = el => {el.classList.add('is-in');io.unobserve(el);pending.delete(el);};
  const io = new IntersectionObserver(entries => {
    for(const e of entries) if(e.isIntersecting || e.boundingClientRect.bottom < 0) show(e.target);
  },{rootMargin:'0px 0px -6% 0px',threshold:.06});

  let sweeping = false;
  const sweep = () => {
    sweeping = false;
    const line = innerHeight * .94;
    pending.forEach(el => {if(!el.isConnected) pending.delete(el);else if(el.getBoundingClientRect().top < line) show(el);});
  };
  const queueSweep = () => {if(!sweeping) {sweeping = true;setTimeout(sweep,100);}};

  let scanning = false;
  const scan = () => {
    scanning = false;
    document.querySelectorAll(TARGETS).forEach(el => {
      if(el.hasAttribute('data-reveal')) return;
      // a short stagger for items side by side: 0, 60, 120, 180 ms
      const index = [...el.parentElement.children].indexOf(el);
      el.style.setProperty('--d',`${(index % 4) * .06}s`);
      el.setAttribute('data-reveal','');
      // products redrawn after the first load (a tab or filter change) that are already on screen
      // fade in together instead of rising one by one
      if(settled && el.matches('.product-grid > .product-card') && el.getBoundingClientRect().top < innerHeight) {
        el.classList.add('is-in','m-quick');
        return;
      }
      pending.add(el);io.observe(el);
    });
    queueSweep();
  };
  // runs before the browser draws the new elements, so redrawn cards never flash
  const queueScan = () => {if(!scanning) {scanning = true;queueMicrotask(scan);}};

  let settled = false;
  setTimeout(() => {settled = true;},1200);
  scan();
  const watcher = new MutationObserver(queueScan);
  watcher.observe(document.body,{childList:true,subtree:true});
  addEventListener('scroll',queueSweep,{passive:true,signal:pageSignal});
  pageSignal.addEventListener('abort',() => {watcher.disconnect();io.disconnect();});
}

// the cart count gives a small pop when it changes
const counts = new WeakMap();
const countWatcher = new MutationObserver(records => {
  for(const r of records) {
    const el = r.target.nodeType === 1 ? r.target : r.target.parentElement;
    if(!el?.classList.contains('bag-count')) continue;
    if(counts.get(el) === el.textContent) continue;
    const first = !counts.has(el);
    counts.set(el,el.textContent);
    if(first || calm) continue;
    el.classList.remove('m-bump');void el.offsetWidth;el.classList.add('m-bump');
  }
});
countWatcher.observe(document.body,{childList:true,characterData:true,subtree:true});
pageSignal.addEventListener('abort',() => countWatcher.disconnect());
document.querySelectorAll('.bag-count').forEach(el => counts.set(el,el.textContent));

// The header stays on top. It gets a soft shadow once the page has scrolled; on phones its search
// row tucks away while scrolling down and returns when scrolling up (or when Search is tapped).
const header = document.querySelector('.header');
if(header) {
  const root = document.documentElement;
  const setHeight = () => {
    root.style.setProperty('--header-h',`${header.offsetHeight}px`);
    if(!header.classList.contains('is-compact')) root.style.setProperty('--header-full',`${header.offsetHeight}px`);
  };
  const phone = matchMedia('(max-width: 700px)');
  let lastY = scrollY;
  const update = () => {
    const y = Math.max(0,scrollY);
    header.classList.toggle('is-scrolled',y > 4);
    if(phone.matches) {
      if(y < 80 || y < lastY - 6) header.classList.remove('is-compact');
      else if(y > lastY + 6) header.classList.add('is-compact');
    } else header.classList.remove('is-compact');
    if(Math.abs(y - lastY) > 6) lastY = y;
    setHeight();
  };
  addEventListener('scroll',update,{passive:true,signal:pageSignal});
  addEventListener('resize',setHeight,{signal:pageSignal});
  header.addEventListener('transitionend',setHeight);
  // the phone bar's Search button and typing in the box always bring the search row back
  document.addEventListener('click',event => {if(event.target.closest('[data-focus-search]')) header.classList.remove('is-compact');},{capture:true,signal:pageSignal});
  header.addEventListener('focusin',() => header.classList.remove('is-compact'));
  setHeight();
  update();
}

// "Shopping made simple": one answer open at a time, and the list keeps room for the longest
// answer, so opening a question never pushes the rest of the page down.
const helpList = document.querySelector('.help-grid');
if(helpList) {
  const items = [...helpList.querySelectorAll('details')];
  const reserve = () => {
    helpList.style.minHeight = '';
    const was = items.map(d => d.open);
    items.forEach(d => {d.open = false;});
    const closed = helpList.offsetHeight;
    let tallest = closed;
    for(const d of items) {d.open = true;tallest = Math.max(tallest,helpList.offsetHeight);d.open = false;}
    items.forEach((d,i) => {d.open = was[i];});
    helpList.style.minHeight = `${tallest}px`;
  };
  // browsers without exclusive accordions still keep a single answer open
  items.forEach(d => d.addEventListener('toggle',() => {if(d.open) items.forEach(o => {if(o !== d) o.open = false;});}));
  reserve();
  addEventListener('resize',reserve,{signal:pageSignal});
  document.fonts?.ready.then(reserve);
}
