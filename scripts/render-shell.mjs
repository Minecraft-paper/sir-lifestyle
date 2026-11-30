import fs from 'node:fs/promises';
import {escapeHtml} from '../dist/catalogue-data.js';
import {securityHeaders} from '../dist/security-headers.js';
const root=new URL('../dist/',import.meta.url);
const config=JSON.parse(await fs.readFile(new URL('public-config.json',root),'utf8'));
await fs.writeFile(new URL('_headers',root),`# Immutable bundled fonts.\n/assets/*.ttf\n  Cache-Control: public, max-age=31536000, immutable\n\n/*\n${Object.entries(securityHeaders(config.supabaseUrl)).map(([name,value])=>`  ${name}: ${value}`).join('\n')}\n`);
const instagram=JSON.parse(await fs.readFile(new URL('data/instagram-products.json',root),'utf8'));
// Category photos, counts and navigation come from current inventory at runtime.
// A saved product export is never authoritative for the initial page shell.
const links='';
for(const name of ['index.html','catalogue/index.html','checkout/index.html','orders/index.html']){
  const file=new URL(name,root);let html=await fs.readFile(file,'utf8');
  html=html.replace(/(<nav id="mobile-nav"[^>]*>)[\s\S]*?<\/nav>/,'$1<a href="/catalogue/">All products</a>'+links+'<a href="/orders/">My orders</a><a href="/merchant-portal/">Merchant portal</a></nav>');
  html=html.replace(/<nav aria-label="Footer categories">[\s\S]*?<\/nav>/,'<nav aria-label="Footer categories"><h2>Shop categories</h2>'+links+'</nav>');
  html=html.replace(/<div class="filters"[^>]*>[\s\S]*?<\/div>/,'<div class="filters" aria-label="Filter products by category"><button class="filter active" data-filter="all" aria-pressed="true">All products</button></div>');
  html=html.replace(/(<p id="results-count"[^>]*>)[^<]*<\/p>/,'$1Loading products…</p>');
  html=html.replace(/<div class="category-grid"[^>]*>[\s\S]*?<\/div>/,'<div class="category-grid" aria-busy="true"><p role="status">Loading categories…</p></div>');
  const p=instagram[0];
  const watchCutout=p.id==='ig-DZiXOqnT17l';
  const heroImage=watchCutout?'/assets/products/brown-dial-watch.png':p.image;
  html=html.replace(/<button class="hero-feature(?: [^"]*)?"[\s\S]*?<\/button>/,`<button class="hero-feature${watchCutout?' hero-watch-cutout':''}" data-product="${p.id}" aria-label="View ${escapeHtml(p.name)}"><span class="feature-art"><img class="catalog-artwork" src="${heroImage}" alt="${escapeHtml(p.name)}"></span><span class="feature-caption"><span class="eyebrow">Watches</span><span class="feature-name">${escapeHtml(p.name)}</span><span class="feature-bottom"><span class="feature-price">Ask for price</span><span class="feature-link">View details</span></span></span><span class="feature-tag">Discover</span></button>`);
  await fs.writeFile(file,html);
}
