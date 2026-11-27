import React, { useCallback } from 'react';
import { X, Check, Truck, Wallet } from 'lucide-react';
import { money, unitPrice } from '../lib/helpers';
import { useEscape, useLockBody } from '../lib/ui';
import { ProductImage } from './Shop';

// Quick view: the full photo, description and stock, without leaving the shop.
export default function ProductSheet({ product: p, inCart, onAdd, onClose, onViewCart }) {
  const close = useCallback(() => onClose(), [onClose]);
  useLockBody(!!p);
  useEscape(!!p, close);
  if (!p) return null;

  const price = unitPrice(p);
  const off = Number(p.discount_price) > 0;
  const soldOut = p.stock <= 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div className="anim-fade absolute inset-0 bg-ink/60" onClick={close} />
      <div className="anim-sheet relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-[28px] bg-ivory shadow-sheet sm:rounded-[28px] md:grid md:grid-cols-2">
        <button onClick={close} className="icon-btn absolute right-3 top-3 z-10 bg-white/90 text-ink shadow-lift hover:bg-white" aria-label="Close">
          <X className="h-5 w-5" />
        </button>

        <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-sand sm:aspect-square md:aspect-auto md:h-full md:min-h-[460px]">
          <ProductImage src={p.image} alt={p.title} eager sizes="(min-width:768px) 448px, 100vw"
            className="absolute inset-0" />
        </div>

        <div className="flex min-h-0 flex-col overflow-y-auto">
          <div className="flex-1 p-6 sm:p-8">
            {p.category && <p className="eyebrow text-gold-deep">{p.category}</p>}
            <h2 id="sheet-title" className="h-display mt-2 pr-10 text-[32px] sm:text-[38px]">{p.title}</h2>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular">
              <span className="text-2xl font-semibold">{money(price)}</span>
              {off && <span className="text-muted line-through">{money(p.price)}</span>}
              {off && <span className="tag bg-gold text-ink">Save {money(p.discount_price)}</span>}
            </div>

            <p className={`mt-3 text-sm font-medium ${soldOut ? 'text-[#9b2c1f]' : p.stock <= 5 ? 'text-[#9b2c1f]' : 'text-[#1f6b3a]'}`}>
              {soldOut ? 'Sold out' : p.stock <= 5 ? `Only ${p.stock} left in stock` : 'In stock'}
            </p>

            {p.description ? (
              <p className="mt-6 whitespace-pre-line text-[15px] leading-relaxed text-ink/80">{p.description}</p>
            ) : null}

            <ul className="mt-7 space-y-2.5 border-t border-line pt-6 text-sm text-ink/75">
              <li className="flex items-center gap-3"><Truck className="h-4 w-4 text-gold-deep" /> Cash on Delivery available</li>
              <li className="flex items-center gap-3"><Wallet className="h-4 w-4 text-gold-deep" /> Or pay with bKash or Nagad</li>
            </ul>
          </div>

          <div className="sticky bottom-0 border-t border-line bg-ivory p-4 pb-safe sm:px-8 sm:py-5">
            <button disabled={soldOut} onClick={() => onAdd(p)} className="btn-dark w-full">
              {soldOut ? 'Sold out' : inCart ? 'Add one more' : `Add to cart · ${money(price)}`}
            </button>
            {inCart > 0 && (
              <button onClick={onViewCart} className="mt-2 flex min-h-[40px] w-full items-center justify-center gap-1.5 text-sm font-medium text-ink/80 hover:text-ink">
                <Check className="h-4 w-4 text-[#1f6b3a]" /> {inCart} in your cart. View cart
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
