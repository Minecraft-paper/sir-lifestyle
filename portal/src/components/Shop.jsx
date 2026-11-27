import React, { useMemo } from 'react';
import { ArrowRight, Truck, Wallet, BadgeCheck, PackageSearch, Search, Instagram, Check } from 'lucide-react';
import { money, unitPrice } from '../lib/helpers';
import { Mark } from './Brand';
import { plural, stagger } from '../lib/ui';

export const INSTAGRAM_URL = 'https://www.instagram.com/sirlifestyle.bd/';

// A product photo that never shows a broken-image icon: if the file fails, the brand mark shows instead.
export function ProductImage({ src, alt, className = '', eager = false, sizes }) {
  return (
    <>
      <span aria-hidden="true" className="absolute inset-0 grid place-items-center">
        <span className="font-display text-2xl font-semibold tracking-[0.2em] text-ink/10">SIR</span>
      </span>
      {src && (
        <img
          src={src}
          alt={alt}
          sizes={sizes}
          loading={eager ? 'eager' : 'lazy'}
          fetchpriority={eager ? 'high' : undefined}
          decoding="async"
          className={`relative h-full w-full object-cover ${className}`}
          onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
        />
      )}
    </>
  );
}

/* ------------------------------ hero ------------------------------ */
export function Hero({ featured, onShop, onTrack, onOpen }) {
  return (
    <section className="spotlight relative overflow-hidden text-ivory">
      <div className="mx-auto grid max-w-shop grid-cols-1 items-center gap-9 [&>*]:min-w-0 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1.15fr_.85fr] lg:gap-16 lg:px-8 lg:py-14">
        <div className="max-w-xl">
          <p className="kicker anim-rise text-gold">Beyond time. Above all.</p>
          <h1 className="h-display anim-rise delay-1 mt-5 text-[42px] sm:text-[58px] lg:text-[68px]">
            Authentic watches, perfumes <em className="font-medium italic text-gold-light">and tech.</em>
          </h1>
          <p className="anim-rise delay-2 mt-5 max-w-md text-[15.5px] leading-relaxed text-ivory/70 sm:text-base">
            New and pre-owned pieces from SIR Lifestyle. Order here, then pay in cash when it arrives, or with bKash or Nagad.
          </p>
          <div className="anim-rise delay-3 mt-8 flex flex-col gap-3 sm:flex-row">
            <button onClick={onShop} className="btn-gold group sm:px-7">
              Shop the collection <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <button onClick={onTrack} className="btn-ghost-light sm:px-6">Track my order</button>
          </div>
        </div>

        {featured && (
          <button onClick={() => onOpen(featured)}
            className="anim-rise delay-3 group flex items-center gap-4 rounded-2xl bg-white/[0.05] p-3 pr-4 text-left ring-1 ring-white/10 transition-colors hover:ring-gold/40 lg:hidden">
            <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink-3">
              <ProductImage src={featured.image} alt="" sizes="80px" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="eyebrow block text-gold">Just in</span>
              <span className="mt-1 block truncate font-medium">{featured.title}</span>
              <span className="mt-0.5 block text-sm text-ivory/65 tabular">{money(unitPrice(featured))}</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-gold transition-transform group-hover:translate-x-0.5" />
          </button>
        )}

        {featured ? (
          <button onClick={() => onOpen(featured)}
            className="anim-rise delay-2 group relative mx-auto hidden w-full max-w-[400px] overflow-hidden rounded-[28px] bg-ink-2 text-left ring-1 ring-white/10 transition-shadow hover:ring-gold/40 lg:ml-auto lg:mr-0 lg:block lg:max-w-[380px]">
            <div className="zoom-frame relative aspect-square overflow-hidden bg-ink-3 lg:aspect-[5/6]">
              <ProductImage src={featured.image} alt={featured.title} eager sizes="(min-width:1024px) 380px, 92vw" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/10 to-transparent" />
              {/* a fine inner frame, like a mount around a print */}
              <div className="pointer-events-none absolute inset-3 rounded-[20px] ring-1 ring-inset ring-gold/25 transition-[box-shadow,inset] duration-500 group-hover:inset-2.5 group-hover:ring-gold/60" />
            </div>
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-6">
              <div className="min-w-0">
                <p className="eyebrow text-gold">Just in</p>
                <p className="mt-1.5 line-clamp-2 font-display text-[24px] font-semibold leading-[1.1] sm:text-[26px]">{featured.title}</p>
                <p className="mt-1 text-sm text-ivory/75 tabular">{money(unitPrice(featured))}</p>
              </div>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold text-ink transition-transform group-hover:translate-x-0.5" aria-hidden="true">
                <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </button>
        ) : (
          <div className="hidden justify-center lg:flex" aria-hidden="true">
            <Mark className="h-60 w-60 opacity-90" />
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------- shop by category ------------------------- */
export function CategoryTiles({ products, onPick, catalogPath = '/catalogue' }) {
  const tiles = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      if (!p.category) continue;
      const t = map.get(p.category) || { name: p.category, count: 0, image: null };
      t.count += 1;
      if (!t.image && p.image) t.image = p.image;
      map.set(p.category, t);
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [products]);

  if (tiles.length < 2) return null;
  return (
    <section className="mx-auto max-w-shop px-4 pt-14 sm:px-6 sm:pt-20 lg:px-8" aria-labelledby="cat-h">
      <div data-reveal>
      <a href={catalogPath} onClick={(e) => { e.preventDefault(); onPick('All'); }}
        className="kicker group -my-3 py-3 transition-colors hover:text-ink">
        Browse <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </a>
      <h2 id="cat-h" className="h-display mt-3 text-[32px] sm:text-[42px]">Shop by category</h2>
      </div>
      <div data-reveal style={{ '--d': '.08s' }} className="scroll-x -mx-4 mt-7 snap-x snap-mandatory gap-3 px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {tiles.map((t) => (
          <button key={t.name} onClick={() => onPick(t.name)}
            className="card-lift zoom-frame group relative aspect-[4/3] w-[64%] shrink-0 snap-start overflow-hidden rounded-xl bg-sand text-left sm:w-auto">
            <ProductImage src={t.image} alt="" sizes="(min-width:1024px) 300px, (min-width:640px) 30vw, 64vw" />
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent transition-opacity duration-500 group-hover:opacity-90" />
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/40 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
            <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-ivory transition-transform duration-500 ease-out group-hover:-translate-y-1 sm:p-5">
              <span className="min-w-0">
                <span className="block truncate font-display text-[21px] font-semibold leading-none sm:text-[23px]">{t.name}</span>
                <span className="mt-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.18em] text-ivory/65">{plural(t.count, 'piece')}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-gold-light transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* --------------------------- product card --------------------------- */
export function ProductCard({ p, inCart, onAdd, onOpen, eager, reveal }) {
  const price = unitPrice(p);
  const off = Number(p.discount_price) > 0;
  const soldOut = p.stock <= 0;
  return (
    <article data-reveal style={reveal} className="group flex flex-col">
      <button onClick={() => onOpen(p)} className="card-lift zoom-frame relative block aspect-square overflow-hidden rounded-xl bg-sand ring-1 ring-inset ring-ink/[0.05]" aria-label={`View ${p.title}`}>
        <ProductImage src={p.image} alt={p.title} eager={eager} sizes="(min-width:1280px) 300px, (min-width:768px) 30vw, 46vw"
          className={soldOut ? 'opacity-60 grayscale-[35%]' : ''} />
        <span className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5 sm:left-3 sm:top-3">
          {p.is_best_seller && <span className="badge bg-ink/90 text-gold-light">Best seller</span>}
          {off && !soldOut && <span className="badge bg-ivory/95 text-ink">Save {money(p.discount_price)}</span>}
        </span>
        {soldOut && (
          <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-2 text-center text-[10.5px] font-semibold uppercase tracking-[0.22em] text-ivory">Sold out</span>
        )}
      </button>

      <div className="flex flex-1 flex-col px-0.5 pt-3.5">
        {p.category && <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-deep">{p.category}</p>}
        <h3 className="mt-1.5 line-clamp-2 font-display text-[17px] font-semibold leading-[1.15] sm:text-[19px]">
          <button onClick={() => onOpen(p)} className="text-left decoration-gold/70 underline-offset-4 hover:underline">{p.title}</button>
        </h3>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 tabular">
          <span className="text-[15px] font-semibold">{money(price)}</span>
          {off && <span className="text-[12.5px] text-muted line-through">{money(p.price)}</span>}
        </div>
        {p.stock > 0 && p.stock <= 5 && <p className="mt-1 text-xs font-medium text-[#9b2c1f]">Only {p.stock} left</p>}

        <div className="mt-auto pt-3.5">
          <button disabled={soldOut} onClick={() => onAdd(p)} className={inCart ? 'btn-card-on' : 'btn-card'}>
            {soldOut ? 'Sold out' : inCart ? <><Check className="h-3.5 w-3.5" /> {inCart} in cart · Add</> : 'Add to cart'}
          </button>
        </div>
      </div>
    </article>
  );
}

export function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-square rounded-xl bg-sand" />
          <div className="mt-3 h-3 w-1/3 rounded bg-sand" />
          <div className="mt-2 h-4 w-4/5 rounded bg-sand" />
          <div className="mt-2 h-4 w-1/4 rounded bg-sand" />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ promises ------------------------------ */
export function Promises() {
  const items = [
    [Truck, 'Cash on Delivery', 'Pay in cash when your order reaches you.'],
    [Wallet, 'bKash and Nagad', 'Pay from your phone at checkout.'],
    [BadgeCheck, 'Authentic', 'New and pre-owned pieces, as described.'],
    [PackageSearch, 'Track every order', 'See status and payment in My orders.'],
  ];
  return (
    <section className="border-b border-line bg-white" aria-label="How buying works">
      <div className="mx-auto grid max-w-shop grid-cols-1 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {items.map(([Icon, t, d], i) => (
          <div key={t} data-reveal style={stagger(i)}
            className={`flex items-start gap-4 py-7 sm:py-9 lg:px-7 lg:first:pl-0 lg:last:pr-0
              ${i > 0 ? 'border-t border-line sm:border-t-0' : ''} ${i > 1 ? 'sm:border-t lg:border-t-0' : ''} ${i % 2 === 1 ? 'sm:pl-7' : ''} ${i > 0 ? 'lg:border-l lg:border-line' : ''} ${i === 2 ? 'lg:pl-7' : ''}`}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full ring-1 ring-gold/60 text-gold-deep"><Icon className="h-[18px] w-[18px]" strokeWidth={1.6} /></span>
            <div>
              <p className="font-display text-[19px] font-semibold leading-tight">{t}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* --------------------------- brand band --------------------------- */
// One quiet statement before the footer: the shop's own line, set large, and its Instagram.
export function BrandBand() {
  return (
    <section className="spotlight relative overflow-hidden text-ivory" aria-labelledby="brand-h">
      <div className="mx-auto flex max-w-shop flex-col items-center px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-8">
        <div data-reveal><Mark className="h-14 w-14 sm:h-16 sm:w-16" /></div>
        <h2 id="brand-h" data-reveal style={{ '--d': '.1s' }} className="h-display mt-6 text-[38px] sm:text-[56px] lg:text-[64px]">
          Beyond time. <em className="font-medium italic text-gold-light">Above all.</em>
        </h2>
        <div data-reveal style={{ '--d': '.2s' }} className="mt-9">
          <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" className="btn-ghost-light px-6">
          <Instagram className="h-4 w-4" /> Follow @sirlifestyle.bd
        </a>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ empty states ------------------------------ */
export function EmptyResults({ search, onClear }) {
  return (
    <div className="mx-auto max-w-sm py-16 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-sand"><Search className="h-6 w-6 text-muted" /></span>
      <p className="mt-5 font-display text-[26px] font-semibold">{search ? `Nothing matches “${search}”` : 'Nothing in this category yet'}</p>
      <p className="mt-2 text-sm text-muted">Try another word, or see everything in the shop.</p>
      <button onClick={onClear} className="btn-dark mt-6">Show all products</button>
    </div>
  );
}

export function EmptyShop() {
  return (
    <div className="mx-auto max-w-sm py-16 text-center">
      <Mark className="mx-auto h-16 w-16 rounded-full bg-ink p-2" />
      <p className="mt-5 font-display text-[28px] font-semibold">New pieces are on the way</p>
      <p className="mt-2 text-sm text-muted">Follow the shop on Instagram to see them first.</p>
      <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" className="btn-dark mt-6"><Instagram className="h-4 w-4" /> @sirlifestyle.bd</a>
    </div>
  );
}
