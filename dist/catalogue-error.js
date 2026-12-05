export function showCatalogueError(){
  window.__hideIntro?.();
  const hero=document.querySelector('#home-hero-feature');
  if(hero){hero.hidden=true;hero.removeAttribute('aria-busy');hero.closest('.home-hero').classList.add('is-empty');}
  document.querySelector('.product-carousel')?.remove();
  document.querySelector('#no-results')?.setAttribute('hidden','');
  document.querySelectorAll('.filters button').forEach(button=>button.remove());
  const count=document.querySelector('#results-count');
  if(count)count.textContent='Inventory temporarily unavailable';
  for(const target of document.querySelectorAll('.category-grid, #home-watch-grid, #new-grid, #product-grid, #checkout-root, #product-page-detail')){
    target.removeAttribute('aria-busy');
    target.innerHTML='<p role="status">We couldn’t load the current inventory. <button type="button" class="text-link" data-retry-catalogue>Try again</button></p>';
    target.querySelector('[data-retry-catalogue]').addEventListener('click',()=>location.reload());
  }
}
