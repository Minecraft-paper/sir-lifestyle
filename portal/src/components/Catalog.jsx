import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, List, SlidersHorizontal, X, Check } from 'lucide-react';
import { money, unitPrice } from '../lib/helpers';
import { useLockBody, useEscape, plural, stagger } from '../lib/ui';
import { ProductImage, GridSkeleton, EmptyResults, EmptyShop } from './Shop';

/*
  The full catalogue: the page header (kept as it was), then a filter sidebar
  beside a toolbar, the products in a grid or a list, and page numbers.
  Every filter here is display only: it narrows the list the shop already loaded.
*/

const PER_PAGE = [12, 24, 48];
const STEP = 100; // the price slider moves in steps of ৳100
const NEW_DAYS = 21; // "New arrival": among the 8 newest pieces, and added in the last three weeks
const NEW_MAX = 8;

const readView = () => { try { return localStorage.getItem('sf_view') === 'list' ? 'list' : 'grid'; } catch { return 'grid'; } };
const saveView = (v) => { try { localStorage.setItem('sf_view', v); } catch { /* ignore */ } };

export default function Catalog({
  go, products, productsLoaded, shown, search, setSearch, searching,
  category, setCategory, chips, sort, setSort, sorts, qtyInCart, onAdd, onOpen,
}) {
  // ---------- price bounds from what is in the shop ----------
  const bounds = useMemo(() => {
    const prices = products.map(unitPrice).filter(Number.isFinite);
    if (!prices.length) return [0, 0];
    return [Math.floor(Math.min(...prices) / STEP) * STEP, Math.ceil(Math.max(...prices) / STEP) * STEP];
  }, [products]);

  const newIds = useMemo(() => {
    const since = Date.now() - NEW_DAYS * 864e5;
    return new Set(products
      .filter((p) => p.created_at && new Date(p.created_at).getTime() > since)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, NEW_MAX)
      .map((p) => p.id));
  }, [products]);

  // ---------- display-only filters ----------
  const [lo, setLo] = useState(null); // null means no limit
  const [hi, setHi] = useState(null);
  const [inStock, setInStock] = useState(false);
  const [soldOut, setSoldOut] = useState(false);
  const [onSale, setOnSale] = useState(false);
  const [view, setViewState] = useState(readView);
  const [perPage, setPerPage] = useState(PER_PAGE[0]);
  const [page, setPage] = useState(1);
  const [sheet, setSheet] = useState(false);
  const topRef = useRef(null);

  const min = Math.max(bounds[0], lo ?? bounds[0]);
  const max = Math.min(bounds[1], hi ?? bounds[1]);
  const priceOn = lo !== null || hi !== null;
  const hasPriceRange = bounds[1] - bounds[0] >= STEP * 2;

  const inPrice = (p) => { const u = unitPrice(p); return u >= min && u <= max; };
  const inStockFilter = (p) => inStock === soldOut || (inStock ? p.stock > 0 : p.stock <= 0);
  const inSale = (p) => !onSale || Number(p.discount_price) > 0;

  const filtered = useMemo(
    () => shown.filter((p) => inPrice(p) && inStockFilter(p) && inSale(p)),
    [shown, min, max, inStock, soldOut, onSale], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // counts beside each choice, within the current price range
  const base = useMemo(() => shown.filter(inPrice), [shown, min, max]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = {
    in: base.filter((p) => p.stock > 0).length,
    out: base.filter((p) => p.stock <= 0).length,
    sale: base.filter((p) => Number(p.discount_price) > 0).length,
  };
  const catCounts = useMemo(() => {
    const m = new Map();
    for (const p of products) if (p.category) m.set(p.category, (m.get(p.category) || 0) + 1);
    return m;
  }, [products]);

  const active = Number(priceOn) + Number(inStock) + Number(soldOut) + Number(onSale);
  const clearFilters = () => { setLo(null); setHi(null); setInStock(false); setSoldOut(false); setOnSale(false); };

  // ---------- pages ----------
  useEffect(() => { setPage(1); }, [category, search, sort, min, max, inStock, soldOut, onSale, perPage]);
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const cur = Math.min(page, pages);
  const from = (cur - 1) * perPage;
  const onPage = filtered.slice(from, from + perPage);
  const turn = (n) => { setPage(n); topRef.current?.scrollIntoView({ block: 'start' }); };

  const setView = (v) => { setViewState(v); saveView(v); };
  const closeSheet = useCallback(() => setSheet(false), []);
  useLockBody(sheet);
  useEscape(sheet, closeSheet);

  // a change of filter, sort, page or view lets the results settle in again (price and search are left out: they change while you drag or type)
  const resultsKey = [category, sort, cur, view, perPage, inStock, soldOut, onSale].join('|');
  const catName = category === 'All' ? 'All pieces' : category === '__best' ? 'Best sellers' : category;

  const filterBody = (
    <FilterBody
      bounds={bounds} min={min} max={max} hasPriceRange={hasPriceRange}
      setMin={(v) => { const n = Math.min(Math.max(Number(v) || 0, bounds[0]), max - STEP); setLo(n <= bounds[0] ? null : n); }}
      setMax={(v) => { const n = Math.max(Math.min(Number(v) || 0, bounds[1]), min + STEP); setHi(n >= bounds[1] ? null : n); }}
      inStock={inStock} setInStock={setInStock} soldOut={soldOut} setSoldOut={setSoldOut}
      onSale={onSale} setOnSale={setOnSale} counts={counts}
      chips={chips} category={category} setCategory={setCategory} catCounts={catCounts} hasBest={chips.some(([k]) => k === '__best')}
      bestCount={products.filter((p) => p.is_best_seller).length} total={products.length}
    />
  );

  return (
    <section id="collection" className="mx-auto max-w-shop px-4 pb-16 pt-8 sm:px-6 sm:pb-24 sm:pt-12 lg:px-8" aria-labelledby="collection-h">
      {/* ---------- page header (unchanged) ---------- */}
      <nav className="flex items-center gap-2 text-xs text-muted" aria-label="Breadcrumb">
        <a href="/" onClick={(e) => { e.preventDefault(); go('/'); }} className="link text-muted">Home</a>
        <span aria-hidden="true">/</span>
        <span className="text-ink" aria-current="page">Catalogue</span>
      </nav>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 id="collection-h" className="h-display text-[36px] sm:text-[52px]">
            {searching ? <>Results for “{search.trim()}”</> : 'The full catalogue'}
          </h1>
          {productsLoaded && products.length > 0 && (
            <p className="mt-2 text-sm text-muted">
              {plural(filtered.length, 'piece')}
              {searching && <> · <button onClick={() => setSearch('')} className="link text-sm">Clear search</button></>}
            </p>
          )}
        </div>
        {products.length > 1 && (
          <label className="flex items-center gap-2 text-sm text-muted">
            <span className="hidden sm:inline">Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="field field-sm w-auto min-w-[170px] rounded-full bg-white pr-9" aria-label="Sort products">
              {sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        )}
      </div>

      {chips.length > 1 && (
        <div className="scroll-x -mx-4 mt-6 gap-2 px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="toolbar" aria-label="Categories">
          {chips.map(([key, label]) => (
            <button key={key} onClick={() => setCategory(key)} aria-pressed={category === key}
              className={`pill ${category === key ? 'pill-on' : 'pill-off'}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {/* ---------- toolbar: the filters open from here ---------- */}
      <div ref={topRef} className="mt-8 flex scroll-mt-32 flex-wrap items-center gap-x-4 gap-y-3 border-y border-line py-3 xl:scroll-mt-24">
        <button onClick={() => setSheet(true)} aria-haspopup="dialog" aria-expanded={sheet}
          className="btn btn-sm min-h-[40px] border border-gold/70 bg-white px-4 text-ink hover:border-gold-deep hover:bg-gold/10">
          <SlidersHorizontal className="h-4 w-4 text-gold-deep" /> Filters
          {active > 0 && <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-ink px-1 text-[10.5px] text-gold-light tabular">{active}</span>}
        </button>
        <p className="text-[13px] text-muted tabular">
          {filtered.length === 0 ? 'No pieces' : <>Showing <span className="text-ink">{from + 1}–{from + onPage.length}</span> of {plural(filtered.length, 'piece')}</>}
          <span className="hidden sm:inline"> in <span className="text-ink">{catName}</span></span>
        </p>
        <div className="ml-auto flex items-center gap-3">
          <label className="hidden items-center gap-2 text-[13px] text-muted md:flex">
            Show
            <select value={perPage} onChange={(e) => setPerPage(Number(e.target.value))} className="field field-sm w-auto rounded-full bg-white pr-8" aria-label="Pieces per page">
              {PER_PAGE.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <div className="flex rounded-full border border-line bg-white p-0.5" role="group" aria-label="Layout">
            {[['grid', LayoutGrid, 'Grid view'], ['list', List, 'List view']].map(([v, Icon, label]) => (
              <button key={v} onClick={() => setView(v)} aria-pressed={view === v} aria-label={label} title={label}
                className={`grid h-10 w-10 place-items-center rounded-full transition-colors ${view === v ? 'bg-ink text-gold-light' : 'text-muted hover:text-ink'}`}>
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* chosen filters, each removable */}
      {active > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {priceOn && <Chosen onClear={() => { setLo(null); setHi(null); }}>{money(min)} – {money(max)}</Chosen>}
          {inStock && <Chosen onClear={() => setInStock(false)}>In stock</Chosen>}
          {soldOut && <Chosen onClear={() => setSoldOut(false)}>Sold out</Chosen>}
          {onSale && <Chosen onClear={() => setOnSale(false)}>On sale</Chosen>}
          <button onClick={clearFilters} className="link ml-1 text-xs text-muted">Clear all</button>
        </div>
      )}

      {/* ---------- results ---------- */}
      <div className="mt-8">
        {!productsLoaded ? (
          <GridSkeleton />
        ) : products.length === 0 ? (
          <EmptyShop />
        ) : shown.length === 0 ? (
          <EmptyResults search={search.trim()} onClear={() => { setSearch(''); setCategory('All'); }} />
        ) : filtered.length === 0 ? (
          <div className="mx-auto max-w-md py-12 text-center">
            <p className="font-display text-[26px] font-semibold">No pieces match these filters</p>
            <p className="mt-2 text-sm text-muted">Widen the price range or clear a filter.</p>
            <button onClick={clearFilters} className="btn-dark mt-6">Clear filters</button>
          </div>
        ) : view === 'grid' ? (
          <div key={resultsKey} className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:gap-x-7 xl:grid-cols-4">
            {onPage.map((p, i) => (
              <CatalogCard key={p.id} reveal={stagger(i)} p={p} isNew={newIds.has(p.id)} eager={i < 4} inCart={qtyInCart(p.id)} onAdd={onAdd} onOpen={onOpen} />
            ))}
          </div>
        ) : (
          <div key={resultsKey} className="space-y-3">
            {onPage.map((p, i) => (
              <CatalogRow key={p.id} reveal={stagger(i, 6)} p={p} eager={i < 3} inCart={qtyInCart(p.id)} onAdd={onAdd} onOpen={onOpen} />
            ))}
          </div>
        )}
      </div>

      {filtered.length > 0 && <Pager cur={cur} pages={pages} onTurn={turn} from={from} shownCount={onPage.length} total={filtered.length} />}

      {/* ---------- the filters drawer, sliding in from the right ---------- */}
      {sheet && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="filters-h">
          <div className="anim-fade absolute inset-0 bg-ink/50" onClick={closeSheet} />
          <div className="anim-slide absolute inset-y-0 right-0 flex w-full max-w-[400px] flex-col bg-white shadow-sheet">
            <div className="flex min-h-[64px] items-center justify-between border-b border-line pl-6 pr-3">
              <h2 id="filters-h" className="font-display text-[26px] font-semibold">Filters</h2>
              <div className="flex items-center gap-1">
                {active > 0 && <button onClick={clearFilters} className="link px-2 text-xs text-gold-deep">Clear all</button>}
                <button onClick={closeSheet} className="icon-btn text-muted hover:text-ink" aria-label="Close filters"><X className="h-5 w-5" /></button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain">{filterBody}</div>
            <div className="border-t border-line px-5 pt-4 pb-safe">
              <button onClick={closeSheet} className="btn-gold w-full">
                Show {plural(filtered.length, 'piece')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------ filter panels ------------------------------ */
function FilterBody({
  bounds, min, max, hasPriceRange, setMin, setMax,
  inStock, setInStock, soldOut, setSoldOut, onSale, setOnSale, counts,
  chips, category, setCategory, catCounts, hasBest, bestCount, total,
}) {
  const span = bounds[1] - bounds[0] || 1;
  const left = ((min - bounds[0]) / span) * 100;
  const right = 100 - ((max - bounds[0]) / span) * 100;
  const cats = chips.filter(([k]) => k !== 'All' && k !== '__best');

  return (
    <div>
      {hasPriceRange && (
        <Section title="Price range">
          <div className="range-dual mt-1">
            <span className="track" />
            <span className="fill" style={{ left: `${left}%`, right: `${right}%` }} />
            <input type="range" min={bounds[0]} max={bounds[1]} step={STEP} value={min} onChange={(e) => setMin(e.target.value)} aria-label="Lowest price" />
            <input type="range" min={bounds[0]} max={bounds[1]} step={STEP} value={max} onChange={(e) => setMax(e.target.value)} aria-label="Highest price" />
          </div>
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <PriceInput label="From" value={min} onCommit={setMin} />
            <span className="text-muted" aria-hidden="true">–</span>
            <PriceInput label="To" value={max} onCommit={setMax} />
          </div>
        </Section>
      )}

      <Section title="Availability">
        <CheckRow checked={inStock} onChange={setInStock} label="In stock" count={counts.in} />
        <CheckRow checked={soldOut} onChange={setSoldOut} label="Sold out" count={counts.out} />
      </Section>

      {counts.sale > 0 || onSale ? (
        <Section title="Offers">
          <CheckRow checked={onSale} onChange={setOnSale} label="On sale" count={counts.sale} />
        </Section>
      ) : null}

      {(cats.length > 0 || hasBest) && (
        <Section title="Category">
          <div role="radiogroup" aria-label="Category">
            <RadioRow checked={category === 'All'} onSelect={() => setCategory('All')} label="All pieces" count={total} />
            {hasBest && <RadioRow checked={category === '__best'} onSelect={() => setCategory('__best')} label="Best sellers" count={bestCount} />}
            {cats.map(([k, label]) => (
              <RadioRow key={k} checked={category === k} onSelect={() => setCategory(k)} label={label} count={catCounts.get(k) || 0} />
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-b border-line last:border-b-0">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="flex min-h-[56px] w-full items-center justify-between px-6 text-left font-display text-[20px] font-semibold">
        {title}
        <ChevronDown className={`h-4 w-4 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-6 pb-6">{children}</div>}
    </div>
  );
}

function CheckRow({ checked, onChange, label, count }) {
  return (
    <label className="flex min-h-[40px] cursor-pointer items-center gap-3 text-sm text-ink/85 hover:text-ink">
      <input type="checkbox" className="check" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="flex-1">{label}</span>
      <span className="text-xs text-muted tabular">{count}</span>
    </label>
  );
}

function RadioRow({ checked, onSelect, label, count }) {
  return (
    <button role="radio" aria-checked={checked} onClick={onSelect}
      className={`flex min-h-[40px] w-full items-center gap-3 text-left text-sm ${checked ? 'font-semibold text-ink' : 'text-ink/75 hover:text-ink'}`}>
      <span className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border transition-colors ${checked ? 'border-ink bg-ink' : 'border-ink/25 bg-white'}`}>
        {checked && <span className="h-1.5 w-1.5 rounded-full bg-gold-light" />}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="text-xs font-normal text-muted tabular">{count}</span>
    </button>
  );
}

// a typed price is only applied when the field is left or Enter is pressed, so typing "15000" is not cut short at "1"
function PriceInput({ label, value, onCommit }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => { setDraft(String(value)); }, [value]);
  const commit = () => { if (draft.trim() !== '' && Number(draft) !== value) onCommit(draft); else setDraft(String(value)); };
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">৳</span>
      <input type="number" inputMode="numeric" min="0" value={draft} onChange={(e) => setDraft(e.target.value)}
        onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }}
        className="field field-sm w-full appearance-none pl-7 tabular [-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
    </label>
  );
}

function Chosen({ children, onClear }) {
  return (
    <span className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-gold/50 bg-gold/10 pl-3 pr-1 text-xs font-medium text-ink tabular">
      {children}
      <button onClick={onClear} className="grid h-7 w-7 place-items-center rounded-full text-ink/60 hover:bg-gold/20 hover:text-ink" aria-label="Remove filter">
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

function Pager({ cur, pages, onTurn, from, shownCount, total }) {
  // 1 … 4 5 6 … 12
  const nums = [];
  for (let n = 1; n <= pages; n += 1) {
    if (n === 1 || n === pages || Math.abs(n - cur) <= 1) nums.push(n);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  const step = 'btn btn-sm min-h-[40px] border border-line bg-white px-4 text-ink hover:border-ink/40 disabled:hover:border-line';
  return (
    <nav className="mt-14 flex flex-col items-center gap-4" aria-label="Pages">
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <button onClick={() => onTurn(cur - 1)} disabled={cur === 1} className={step}>
            <ChevronLeft className="h-4 w-4" /> Previous
          </button>
          <div className="hidden items-center gap-1.5 sm:flex">
            {nums.map((n, i) => (n === '…' ? (
              <span key={`gap${i}`} className="px-1 text-muted" aria-hidden="true">…</span>
            ) : (
              <button key={n} onClick={() => onTurn(n)} aria-current={n === cur ? 'page' : undefined} aria-label={`Page ${n}`}
                className={`grid h-10 min-w-[40px] place-items-center rounded-full px-2 text-sm font-medium tabular transition-colors ${n === cur ? 'bg-ink text-gold-light' : 'text-ink hover:bg-sand'}`}>
                {n}
              </button>
            )))}
          </div>
          <span className="px-2 text-sm text-muted tabular sm:hidden">Page {cur} of {pages}</span>
          <button onClick={() => onTurn(cur + 1)} disabled={cur === pages} className={step}>
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
      <p className="text-xs text-muted tabular">Showing {from + 1} to {from + shownCount} of {plural(total, 'piece')}</p>
    </nav>
  );
}

/* ------------------------------ product in the grid ------------------------------ */
function Badges({ p, soldOut, isNew }) {
  const list = [
    !soldOut && Number(p.discount_price) > 0 && <span key="save" className="badge bg-ink/90 text-gold-light">Save {money(p.discount_price)}</span>,
    !soldOut && isNew && <span key="new" className="badge bg-gold text-ink">New arrival</span>,
    p.is_best_seller && <span key="best" className="badge bg-ivory/95 text-ink">Best seller</span>,
  ].filter(Boolean).slice(0, 2);
  return <span className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5 sm:left-3 sm:top-3">{list}</span>;
}

function Price({ p, big = false }) {
  const off = Number(p.discount_price) > 0;
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 tabular">
      <span className={`${big ? 'text-[19px]' : 'text-[15.5px] sm:text-[16.5px]'} font-semibold text-ink`}>{money(unitPrice(p))}</span>
      {off && <span className="text-[12.5px] text-muted line-through">{money(p.price)}</span>}
    </div>
  );
}

function AddButton({ p, inCart, onAdd }) {
  const soldOut = p.stock <= 0;
  return (
    <button disabled={soldOut} onClick={() => onAdd(p)} className={inCart ? 'btn-card-on' : 'btn-card'}>
      {soldOut ? 'Sold out' : inCart ? <><Check className="h-3.5 w-3.5" /> {inCart} in cart · Add</> : 'Add to cart'}
    </button>
  );
}

function CatalogCard({ p, inCart, onAdd, onOpen, eager, isNew, reveal }) {
  const soldOut = p.stock <= 0;
  return (
    <article data-reveal style={reveal} className="group flex flex-col">
      <button onClick={() => onOpen(p)} className="card-lift zoom-frame relative block aspect-square overflow-hidden rounded-xl bg-sand ring-1 ring-inset ring-ink/[0.05]" aria-label={`View ${p.title}`}>
        <ProductImage src={p.image} alt={p.title} eager={eager} sizes="(min-width:1280px) 290px, (min-width:768px) 30vw, 46vw"
          className={soldOut ? 'opacity-60 grayscale-[35%]' : ''} />
        <Badges p={p} soldOut={soldOut} isNew={isNew} />
        {soldOut ? (
          <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-2 text-center text-[10.5px] font-semibold uppercase tracking-[0.22em] text-ivory">Sold out</span>
        ) : (
          <span aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 bottom-3 hidden translate-y-2 rounded-full bg-white/95 py-2.5 text-center text-[10.5px] font-semibold uppercase tracking-[0.18em] text-ink opacity-0 shadow-lift transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 [@media(hover:hover)]:block">
            View details
          </span>
        )}
      </button>
      <div className="flex flex-1 flex-col pt-3.5">
        <h3 className="line-clamp-2 font-display text-[17px] font-semibold leading-[1.15] sm:text-[19px]">
          <button onClick={() => onOpen(p)} className="text-left decoration-gold/70 underline-offset-4 hover:underline">{p.title}</button>
        </h3>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 tabular">
          <span className="text-[15.5px] font-semibold text-gold-deep">{money(unitPrice(p))}</span>
          {Number(p.discount_price) > 0 && <span className="text-[12.5px] text-muted line-through">{money(p.price)}</span>}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">
          <span className="truncate">{p.category || 'SIR Lifestyle'}</span>
          {p.stock > 0 && p.stock <= 5 && <span className="shrink-0 font-medium text-[#9b2c1f]">Only {p.stock} left</span>}
        </div>
        <div className="mt-auto pt-3.5"><AddButton p={p} inCart={inCart} onAdd={onAdd} /></div>
      </div>
    </article>
  );
}

/* ------------------------------ product in the list ------------------------------ */
function CatalogRow({ p, inCart, onAdd, onOpen, eager, reveal }) {
  const soldOut = p.stock <= 0;
  return (
    <article data-reveal style={reveal} className="flex gap-3 rounded-xl border border-line bg-white p-3 transition-shadow hover:shadow-lift sm:gap-5 sm:p-4">
      <button onClick={() => onOpen(p)} className="zoom-frame relative block aspect-square w-28 shrink-0 self-start overflow-hidden rounded-lg bg-sand sm:w-40 md:w-44" aria-label={`View ${p.title}`}>
        <ProductImage src={p.image} alt={p.title} eager={eager} sizes="176px" className={soldOut ? 'opacity-60 grayscale-[35%]' : ''} />
        {soldOut && <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-1.5 text-center text-[9.5px] font-semibold uppercase tracking-[0.2em] text-ivory">Sold out</span>}
      </button>

      <div className="flex min-w-0 flex-1 flex-col md:flex-row md:gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {p.category && <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-deep">{p.category}</p>}
            {p.is_best_seller && <span className="badge bg-ink text-gold-light">Best seller</span>}
            {Number(p.discount_price) > 0 && !soldOut && <span className="badge bg-gold/15 text-gold-deep">Save {money(p.discount_price)}</span>}
          </div>
          <h3 className="mt-1.5 line-clamp-2 font-display text-[18px] font-semibold leading-[1.15] sm:text-[22px]">
            <button onClick={() => onOpen(p)} className="text-left decoration-gold/70 underline-offset-4 hover:underline">{p.title}</button>
          </h3>
          {p.description && <p className="mt-2 hidden text-sm leading-relaxed text-muted sm:line-clamp-3">{p.description}</p>}
        </div>

        <div className="mt-3 flex flex-col gap-2 md:mt-0 md:w-48 md:shrink-0 md:justify-center md:border-l md:border-line md:pl-6">
          <div>
            <Price p={p} big />
            {p.stock > 0 && p.stock <= 5 && <p className="mt-0.5 text-xs font-medium text-[#9b2c1f]">Only {p.stock} left</p>}
          </div>
          <AddButton p={p} inCart={inCart} onAdd={onAdd} />
        </div>
      </div>
    </article>
  );
}
