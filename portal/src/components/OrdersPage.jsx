import React from 'react';
import { Package, Check, XCircle, LogIn } from 'lucide-react';
import { money } from '../lib/helpers';
import { fmtDate, plural, stagger } from '../lib/ui';
import { ProductImage } from './Shop';

const STEPS = ['Order Placed', 'Confirmed', 'Shipped', 'Delivered'];
const CLOSED = ['Delivered', 'Cancelled'];

/* ------------------------------ status tracker ------------------------------ */
function Progress({ status }) {
  if (status === 'Cancelled') {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-[#f8e3df] px-4 py-3 text-sm font-medium text-[#9b2c1f]">
        <XCircle className="h-4 w-4" /> This order was cancelled.
      </p>
    );
  }
  const at = Math.max(0, STEPS.indexOf(status));
  return (
    <ol className="grid grid-cols-4" aria-label={`Status: ${status}`}>
      {STEPS.map((s, i) => {
        const done = i <= at;
        return (
          <li key={s} className="relative flex flex-col items-center text-center">
            {/* the line from the step before; drawn under the dots */}
            {i > 0 && <span className={`absolute right-1/2 top-[13px] z-0 h-[2px] w-full ${done ? 'bg-ink' : 'bg-line'}`} aria-hidden="true" />}
            <span className={`relative z-10 grid h-7 w-7 place-items-center rounded-full border-2 ${done ? 'border-ink bg-ink text-gold-light' : 'border-line bg-white'}`}>
              {done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
            </span>
            <span className={`mt-2 text-[11px] leading-tight sm:text-xs ${i === at ? 'font-semibold text-ink' : done ? 'text-ink/70' : 'text-muted'}`}>
              {s === 'Order Placed' ? 'Placed' : s}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------ tags ------------------------------ */
const statusTag = (s) => {
  if (s === 'Cancelled') return <span className="tag-bad">Cancelled</span>;
  if (s === 'Delivered') return <span className="tag-paid">Delivered</span>;
  if (s === 'Shipped') return <span className="tag-neutral">On its way</span>;
  if (s === 'Confirmed') return <span className="tag-neutral">Confirmed</span>;
  return <span className="tag-neutral">Placed</span>;
};

const payTag = (o) => {
  if (o.payment_status === 'Paid') return <span className="tag-paid">Paid</span>;
  if (o.payment_method === 'Cash on Delivery') return <span className="tag-cod">Pay on delivery</span>;
  // the customer sent a transaction ID by hand; the shop still has to check it
  if (o.payment_details?.trx_id) return <span className="tag-wait">Payment being checked</span>;
  return <span className="tag-wait">Waiting for payment</span>;
};

/* ------------------------------ one order ------------------------------ */
function OrderCard({ o, products, methods, payNow, reveal }) {
  const items = o.items || [];
  // order lines keep the title and quantity; the photo comes from the shop's own product, when it is still listed
  const productOf = (i) => products.find((p) => (i.product_id && p.id === i.product_id) || (i.title && p.title === i.title));
  const first = items[0];
  const firstPic = first ? productOf(first)?.image : null;
  const units = items.reduce((n, i) => n + (Number(i.qty) || 0), 0);
  const headline = !first
    ? 'Order'
    : items.length === 1
      ? `${first.title || 'Item'}${first.qty > 1 ? ` × ${first.qty}` : ''}`
      : `${first.title || 'Item'} + ${plural(items.length - 1, 'more item')}`;

  const trx = o.payment_details?.gateway_ref || o.payment_details?.trx_id;
  const canPay = o.payment_status !== 'Paid' && o.status !== 'Cancelled'
    && methods[(o.payment_method || '').toLowerCase()] && !o.payment_details?.trx_id;

  return (
    <li data-reveal style={reveal} className="panel overflow-hidden">
      {/* what was bought, which order it is, where it stands */}
      <div className="flex gap-4 px-4 py-4 sm:px-6 sm:py-5">
        <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-sand sm:h-[72px] sm:w-[72px]">
          <ProductImage src={firstPic} alt="" sizes="72px" />
          {items.length > 1 && (
            <span className="absolute bottom-1 right-1 rounded-full bg-ink/85 px-1.5 py-0.5 text-[10px] font-semibold text-ivory tabular">+{items.length - 1}</span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-display text-[19px] font-semibold leading-tight sm:text-[21px]">{headline}</p>
          <p className="mt-1 text-xs text-muted">
            Order <span className="font-mono font-semibold text-ink/80">{o.id}</span>
            <span aria-hidden="true"> · </span>{fmtDate(o.created_at)}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">{statusTag(o.status)}{payTag(o)}</div>
        </div>
        <div className="hidden shrink-0 text-right sm:block">
          <p className="text-lg font-semibold tabular">{money(o.total)}</p>
          <p className="text-xs text-muted">{plural(units || items.length, 'item')}</p>
        </div>
      </div>

      <div className="space-y-5 border-t border-line bg-ivory/40 px-4 py-5 sm:px-6">
        <Progress status={o.status} />

        {items.length > 1 && (
          <ul className="divide-y divide-line rounded-xl border border-line bg-white">
            {items.map((i, k) => (
              <li key={k} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-sand">
                  <ProductImage src={productOf(i)?.image} alt="" sizes="40px" />
                </span>
                <span className="min-w-0 flex-1 truncate text-ink/85">{i.title || 'Item'}</span>
                <span className="shrink-0 text-muted tabular">× {i.qty ?? ''}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-lg font-semibold tabular sm:hidden">{money(o.total)}</p>
            <p className="text-xs text-muted">Paying by {o.payment_method}</p>
            {o.payment_status === 'Paid' && trx && (
              <p className="mt-1 text-xs text-[#1f6b3a]">Transaction ID <b className="font-mono">{trx}</b></p>
            )}
            {o.payment_status !== 'Paid' && o.payment_details?.trx_id && (
              <p className="mt-1 text-xs text-muted">You sent transaction ID <b className="font-mono text-ink/80">{o.payment_details.trx_id}</b>. The shop will confirm it.</p>
            )}
          </div>
          {canPay && (
            <button onClick={() => payNow(o)} className="btn-gold btn-sm">Pay now with {o.payment_method}</button>
          )}
        </div>
      </div>
    </li>
  );
}

/* ------------------------------ page ------------------------------ */
export default function OrdersPage({ session, orders, products = [], methods, payNow, onSignIn, onShop }) {
  const open = orders.filter((o) => !CLOSED.includes(o.status));
  const past = orders.filter((o) => CLOSED.includes(o.status));
  const group = (title, list) => list.length > 0 && (
    <div className="mt-10 first:mt-8">
      <h2 className="flex items-baseline gap-2 font-display text-[24px] font-semibold">
        {title} <span className="font-sans text-sm font-normal text-muted tabular">{list.length}</span>
      </h2>
      <ul className="mt-4 space-y-4">
        {list.map((o, i) => <OrderCard key={o.id} reveal={stagger(i, 3)} o={o} products={products} methods={methods} payNow={payNow} />)}
      </ul>
    </div>
  );

  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="h-display text-[40px] sm:text-[48px]">My orders</h1>

      {!session ? (
        <div className="panel mt-8 p-8 text-center">
          <Package className="mx-auto h-8 w-8 text-muted" />
          <p className="mt-4 font-display text-[24px] font-semibold">Sign in to see your orders</p>
          <p className="mt-1 text-sm text-muted">Use the same Google account or phone number you ordered with.</p>
          <button onClick={onSignIn} className="btn-dark mt-6"><LogIn className="h-4 w-4" /> Sign in</button>
        </div>
      ) : orders.length === 0 ? (
        <div className="panel mt-8 p-8 text-center">
          <Package className="mx-auto h-8 w-8 text-muted" />
          <p className="mt-4 font-display text-[24px] font-semibold">No orders yet</p>
          <p className="mt-1 text-sm text-muted">When you place an order, you can follow it here.</p>
          <button onClick={onShop} className="btn-dark mt-6">Browse the collection</button>
        </div>
      ) : (
        <div>
          {group('In progress', open)}
          {group('Past orders', past)}
        </div>
      )}
    </section>
  );
}
