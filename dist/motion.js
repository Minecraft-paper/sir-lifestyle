// Keep shopping steady: motion is reserved for feedback and the first hero.
window.__page ??= new AbortController();
const signal = window.__page.signal;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
document.documentElement.classList.remove('motion-ready');
const counts = new WeakMap();
document.querySelectorAll('.bag-count').forEach(el=>counts.set(el,el.textContent));
const watcher = new MutationObserver(records=>{
  for(const record of records){
    const el=record.target.nodeType===1?record.target:record.target.parentElement;
    if(!el?.classList.contains('bag-count')||counts.get(el)===el.textContent)continue;
    const previous=counts.get(el);counts.set(el,el.textContent);
    if(previous===undefined||reduced.matches)continue;
    el.getAnimations().forEach(animation=>animation.cancel());
    el.animate([{transform:'scale(1)'},{transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:220,easing:'ease-out'});
  }
});
watcher.observe(document.body,{childList:true,characterData:true,subtree:true});
signal.addEventListener('abort',()=>watcher.disconnect(),{once:true});
const header=document.querySelector('.header');
if(header){
  const root=document.documentElement;
  const phone=matchMedia('(max-width:700px)');
  const watchCollection=document.getElementById('watch-collection');
  const collectionInset=watchCollection
    ? (parseFloat(getComputedStyle(root).scrollPaddingTop)||0)
      + (parseFloat(getComputedStyle(watchCollection).scrollMarginTop)||0)
    : 0;
  const measure=()=>{
    const height=header.offsetHeight;
    root.style.setProperty('--header-h',height+'px');
    if(!header.classList.contains('is-compact'))root.style.setProperty('--header-full',height+'px');
    if(watchCollection) {
      const reachesHeader=watchCollection.getBoundingClientRect().top<=Math.max(height,collectionInset)+1;
      header.classList.toggle('at-watch-collection',reachesHeader);
    }
  };
  let lastY=scrollY;
  const update=()=>{
    const y=Math.max(0,scrollY);
    header.classList.toggle('is-scrolled',y>4);
    if(!phone.matches||y<80||y<lastY-6)header.classList.remove('is-compact');
    else if(y>lastY+6&&!header.contains(document.activeElement))header.classList.add('is-compact');
    if(Math.abs(y-lastY)>6)lastY=y;
    measure();
  };
  addEventListener('scroll',update,{passive:true,signal});
  addEventListener('resize',measure,{signal});
  header.addEventListener('focusin',()=>{header.classList.remove('is-compact');measure();},{signal});
  document.addEventListener('click',event=>{if(event.target.closest('[data-focus-search]')){header.classList.remove('is-compact');measure();}},{capture:true,signal});
  const observer=new ResizeObserver(measure);observer.observe(header);
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  update();
}
