import React, { useEffect, useRef, useState } from 'react';
import { ShoppingBag, Search, User, LogOut, ShieldCheck, Crown, X, Package, ChevronDown } from 'lucide-react';
import { Logo } from './Brand';

export default function Header({
  path, go, portalPath, catalogPath, session, staff, role, identity, cartCount, onCart, onSignIn, onSignOut, search, setSearch,
}) {
  const [menu, setMenu] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const menuRef = useRef(null);
  const mobileInput = useRef(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e) => { if (!menuRef.current?.contains(e.target)) setMenu(false); };
    const esc = (e) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [menu]);

  useEffect(() => { if (mobileSearch) mobileInput.current?.focus(); }, [mobileSearch]);

  // a soft shadow under the header once the page has scrolled
  const [lifted, setLifted] = useState(false);
  useEffect(() => {
    const onScroll = () => setLifted(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const link = (to) => (e) => { e.preventDefault(); setMenu(false); go(to); };
  const inPortal = path === portalPath;

  // typing anywhere takes the customer to the catalogue and its results
  const onSearch = (v) => {
    setSearch(v);
    if (path !== catalogPath) go(catalogPath);
  };

  // the shop's tabs; staff also get the portal. My orders lives in the account menu.
  const tabs = [
    ['/', 'Home'],
    [catalogPath, 'Catalogue'],
    ...(staff ? [[portalPath, 'Portal']] : []),
  ];
  const tabLink = (to, label, cls) => (
    <a key={to} href={to} onClick={link(to)} aria-current={path === to ? 'page' : undefined}
      className={`${cls} ${path === to ? 'text-gold-light after:scale-x-100' : 'text-ivory/70 hover:text-ivory after:scale-x-0'}
        relative after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:bg-gold after:transition-transform after:duration-200`}>
      {label}
    </a>
  );
  const submitSearch = (e) => {
    e.preventDefault();
    document.getElementById('collection')?.scrollIntoView({ block: 'start' });
    e.currentTarget.querySelector('input')?.blur();
  };

  const searchBox = (ref, extra = '') => (
    <form role="search" onSubmit={submitSearch} className={`relative ${extra}`}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ivory/45" />
      <input
        ref={ref}
        type="search"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        placeholder="Search watches, perfumes, phones…"
        aria-label="Search products"
        className="h-11 w-full rounded-full border border-white/10 bg-white/[0.06] pl-10 pr-4 text-[14px] text-ivory placeholder:text-ivory/40 transition-colors focus:border-gold/70 focus:bg-white/[0.09] focus:outline-none"
      />
    </form>
  );

  return (
    <>
      <header className={`sticky top-0 z-40 border-b border-white/[0.06] bg-ink text-ivory transition-shadow duration-300 ${lifted ? 'shadow-[0_10px_30px_-12px_rgba(14,13,11,.55)]' : ''}`}>
        <div className="mx-auto flex h-[68px] max-w-shop items-center gap-3 px-4 sm:h-[76px] sm:gap-6 sm:px-6 lg:px-8">
          <Logo onClick={link('/')} />

          {!inPortal && (
            <nav className="hidden items-center gap-6 xl:ml-8 xl:flex" aria-label="Shop">
              {tabs.map(([to, label]) => tabLink(to, label, 'flex min-h-[44px] items-center text-[13px] font-medium tracking-[0.04em] after:bottom-2.5'))}
            </nav>
          )}

          {inPortal ? <span className="flex-1" /> : searchBox(null, 'hidden md:block flex-1 max-w-md mx-auto')}

          <nav className={`ml-auto flex items-center gap-0.5 sm:gap-1.5 ${inPortal ? '' : 'md:ml-0'}`} aria-label="Main">
            {!inPortal && (
              <button onClick={() => setMobileSearch((v) => !v)} className="icon-btn text-ivory/80 hover:text-gold-light md:hidden"
                aria-label={mobileSearch ? 'Close search' : 'Search'} aria-expanded={mobileSearch}>
                {mobileSearch ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
              </button>
            )}

            {staff && inPortal && (
              <a href={portalPath} onClick={link(portalPath)} className="btn-gold btn-sm hidden sm:inline-flex">
                {role === 'owner' ? <Crown className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                Portal
              </a>
            )}

            {session ? (
              <div className="relative" ref={menuRef}>
                <button onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-full px-2.5 text-ivory/85 transition-colors hover:text-gold-light">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.08] ring-1 ring-gold/40">
                    <User className="h-4 w-4 text-gold-light" />
                  </span>
                  <ChevronDown className={`hidden h-3.5 w-3.5 transition-transform sm:block ${menu ? 'rotate-180' : ''}`} />
                  <span className="sr-only">Account</span>
                </button>
                {menu && (
                  <div role="menu" className="anim-fade absolute right-0 top-[calc(100%+8px)] z-50 w-64 overflow-hidden rounded-2xl bg-white text-ink shadow-sheet ring-1 ring-line">
                    <div className="border-b border-line px-4 py-3">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-muted">Signed in as</p>
                      <p className="mt-0.5 truncate text-sm font-medium">{identity}</p>
                      {staff && <p className="mt-1 text-xs capitalize text-gold-deep">{role === 'ta' ? 'TA' : role}</p>}
                    </div>
                    {/* everyone signed in has their own orders; staff also get the portal */}
                    <a role="menuitem" href="/orders" onClick={link('/orders')} aria-current={path === '/orders' ? 'page' : undefined}
                      className={`flex min-h-[44px] items-center gap-3 px-4 text-sm transition-colors hover:bg-ivory ${path === '/orders' ? 'font-semibold' : ''}`}>
                      <Package className="h-4 w-4 text-muted" /> My orders
                    </a>
                    {staff && (
                      <a role="menuitem" href={portalPath} onClick={link(portalPath)} aria-current={inPortal ? 'page' : undefined}
                        className={`flex min-h-[44px] items-center gap-3 px-4 text-sm transition-colors hover:bg-ivory ${inPortal ? 'font-semibold' : ''}`}>
                        <ShieldCheck className="h-4 w-4 text-muted" /> Merchant portal
                      </a>
                    )}
                    <button role="menuitem" onClick={() => { setMenu(false); onSignOut(); }} className="flex min-h-[44px] w-full items-center gap-3 border-t border-line px-4 text-left text-sm text-[#9b2c1f] hover:bg-[#fbf1ef]">
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button onClick={onSignIn} className="btn-ghost-light btn-sm hidden sm:inline-flex">Sign in</button>
                <button onClick={onSignIn} className="icon-btn text-ivory/80 hover:text-gold-light sm:hidden" aria-label="Sign in">
                  <User className="h-5 w-5" />
                </button>
              </>
            )}

            <button onClick={onCart} className="icon-btn relative text-ivory/85 hover:text-gold-light" aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}>
              <ShoppingBag className="h-[21px] w-[21px]" />
              {cartCount > 0 && (
                <span key={cartCount} className="anim-pop absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gold px-1 text-[10.5px] font-bold text-ink tabular">
                  {cartCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        {mobileSearch && !inPortal && (
          <div className="anim-fade border-t border-white/[0.06] px-4 pb-3 pt-2 md:hidden">
            {searchBox(mobileInput)}
          </div>
        )}

        {!inPortal && (
          <nav className="border-t border-white/[0.06] xl:hidden" aria-label="Shop">
            <div className="mx-auto grid max-w-shop px-4 sm:px-6" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
              {tabs.map(([to, label]) => tabLink(to, label, 'flex min-h-[44px] items-center justify-center text-[13px] font-medium'))}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
