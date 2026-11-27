import React from 'react';
import { Instagram } from 'lucide-react';
import { STORE_NAME } from '../config';
import { Logo } from './Brand';
import { INSTAGRAM_URL } from './Shop';

export default function Footer({ go, catalogPath, categories, onCategory, onStaff, session }) {
  const nav = (to) => (e) => { e.preventDefault(); go(to); };
  const cats = categories.filter((c) => c !== 'All').slice(0, 5);
  return (
    <footer className="bg-ink text-ivory/70">
      <div className="mx-auto grid max-w-shop gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
        <div className="max-w-xs">
          <Logo onClick={nav('/')} tagline={false} />
        </div>

        <div>
          <p className="eyebrow text-gold">Shop</p>
          <ul className="mt-4 space-y-1 text-sm">
            <li><a href={catalogPath} onClick={nav(catalogPath)} className="ul-draw inline-block py-1.5 [--ul-y:calc(100%_-_5px)] hover:text-gold-light">Full catalogue</a></li>
            {cats.map((c) => (
              <li key={c}><button onClick={() => onCategory(c)} className="ul-draw py-1.5 text-left [--ul-y:calc(100%_-_5px)] hover:text-gold-light">{c}</button></li>
            ))}
          </ul>
        </div>

        <div>
          <p className="eyebrow text-gold">Help</p>
          <ul className="mt-4 space-y-1 text-sm">
            <li><a href="/orders" onClick={nav('/orders')} className="ul-draw inline-block py-1.5 [--ul-y:calc(100%_-_5px)] hover:text-gold-light">My orders</a></li>
            <li className="py-1.5">Cash on Delivery, bKash, Nagad</li>
          </ul>
        </div>

        <div>
          <p className="eyebrow text-gold">Follow</p>
          <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" className="group mt-4 inline-flex min-h-[44px] items-center gap-2 text-sm transition-colors hover:text-gold-light">
            <Instagram className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" /> @sirlifestyle.bd
          </a>
        </div>
      </div>

      <div className="border-t border-white/[0.07]">
        <div className="mx-auto flex max-w-shop flex-col gap-2 px-4 py-5 pb-safe text-xs text-ivory/45 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} {STORE_NAME}</p>
          {!session && <button onClick={onStaff} className="self-start py-1 hover:text-ivory/80 sm:self-auto">Staff sign in</button>}
        </div>
      </div>
    </footer>
  );
}
