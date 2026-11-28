import fs from 'node:fs/promises';
import {escapeHtml,mergeCatalogue} from '../dist/catalogue-data.js';
const root=new URL('../dist/',import.meta.url);
const instagram=JSON.parse(await fs.readFile(new URL('data/instagram-products.json',root),'utf8'));
const saved=JSON.parse(await fs.readFile(new URL('data/sir-fashion-products.json',root),'utf8'));
const products=mergeCatalogue(instagram,saved),categories=[...new Set(products.map(p=>p.category))];
const url=c=>'/catalogue/?'+new URLSearchParams({category:c});
const links=categories.map(c=>`<a href="${escapeHtml(url(c))}">${escapeHtml(c)}</a>`).join('');
for(const name of ['index.html','catalogue/index.html']){
  const file=new URL(name,root);let html=await fs.readFile(file,'utf8');
  html=html.replace(/(<nav id="mobile-nav"[^>]*>)[\s\S]*?<\/nav>/,'$1<a href="/catalogue/">All products</a>'+links+'<a href="/orders/">My orders</a><a href="/merchant-portal/">Merchant portal</a><a href="/#shopping-help">Shopping help</a></nav>');
  html=html.replace(/<nav aria-label="Footer categories">[\s\S]*?<\/nav>/,'<nav aria-label="Footer categories"><h2>Shop categories</h2>'+links+'</nav>');
  html=html.replace(/<div class="filters"[^>]*>[\s\S]*?<\/div>/,'<div class="filters" aria-label="Filter products by category">'+[['all','All products'],...categories.map(c=>[c,c])].map(([c,l])=>`<button class="filter${c==='all'?' active':''}" data-filter="${escapeHtml(c)}" aria-pressed="${c==='all'}">${escapeHtml(l)}</button>`).join('')+'</div>');
  html=html.replace(/(<p id="results-count"[^>]*>)[^<]*<\/p>/,'$1Loading products…</p>');
  html=html.replace(/<div class="category-grid">[\s\S]*?<\/div>/,'<div class="category-grid">'+categories.map(c=>{const p=products.find(p=>p.category===c),n=products.filter(p=>p.category===c).length;return `<a href="${escapeHtml(url(c))}"><img src="${p.image.startsWith('/img/')?'/assets/products/sir-fashion-4.jpg':escapeHtml(p.image)}" alt=""><span>${escapeHtml(c)}<small>${n} ${n===1?'listing':'listings'}</small></span></a>`;}).join('')+'</div>');
  const p=instagram[0];
  const watchCutout=p.id==='ig-DZiXOqnT17l';
  const heroImage=watchCutout?'/assets/products/brown-dial-watch.png':p.image;
  html=html.replace(/<button class="hero-feature(?: [^"]*)?"[\s\S]*?<\/button>/,`<button class="hero-feature${watchCutout?' hero-watch-cutout':''}" data-product="${p.id}" aria-label="View ${escapeHtml(p.name)}"><span class="feature-art"><img class="catalog-artwork" src="${heroImage}" alt="${escapeHtml(p.name)}"></span><span class="feature-caption"><span class="eyebrow">Watches</span><span class="feature-name">${escapeHtml(p.name)}</span><span class="feature-bottom"><span class="feature-price">Ask for price</span><span class="feature-link">View details</span></span></span><span class="feature-tag">Discover</span></button>`);
  await fs.writeFile(file,html);
}
