import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, Minus, Plus, ArrowLeft, ShoppingBag, Banknote, Smartphone, Copy, Check, Lock, Trash2 } from 'lucide-react';
import { money, unitPrice } from '../lib/helpers';
import { useEscape, useLockBody, plural } from '../lib/ui';
import { ProductImage } from './Shop';

const METHOD_ICON = { 'Cash on Delivery': Banknote };

export default function CartDrawer({
  open, onClose, lines, cartTotal, cartCount, changeQty, form, setForm, methods, session, busy, placeOrder,
  payments, manualNumbers, onShop,
}) {
  const [step, setStep] = useState('bag');
  const [copied, setCopied] = useState(false);
  const panel = useRef(null);
  const close = useCallback(() => onClose(), [onClose]);
  useLockBody(open);
  useEscape(open, close);

  useEffect(() => { if (open) panel.current?.focus(); else setStep('bag'); }, [open]);
  useEffect(() => { if (lines.length === 0) setStep('bag'); }, [lines.length]);
  useEffect(() => { panel.current?.querySelector('[data-scroll]')?.scrollTo(0, 0); }, [step]);

  if (!open) return null;

  const online = form.payment !== 'Cash on Delivery' && !!methods[form.payment.toLowerCase()];
  const manual = form.payment !== 'Cash on Delivery' && !online;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const copyNumber = async () => {
    try { await navigator.clipboard.writeText(manualNumbers[form.payment]); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };

  const describe = (m) => {
    if (m === 'Cash on Delivery') return 'Pay in cash when your order arrives.';
    return methods[m.toLowerCase()]
      ? `Pay on the ${m} page and we receive the payment straight away. Then come back here to shop for more.`
      : `Send money to our ${m} number, then type the transaction ID.`;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="cart-title">
      <div className="anim-fade absolute inset-0 bg-ink/55" onClick={close} />
      <aside ref={panel} tabIndex={-1} className="anim-slide relative flex h-full w-full max-w-[440px] flex-col bg-ivory shadow-sheet outline-none">
        {/* top bar */}
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-line px-3 sm:px-5">
          {step === 'checkout' ? (
            <button onClick={() => setStep('bag')} className="icon-btn -ml-1 hover:bg-sand" aria-label="Back to cart"><ArrowLeft className="h-5 w-5" /></button>
          ) : <span className="w-1" />}
          <h2 id="cart-title" className="flex-1 font-display text-[24px] font-semibold">
            {step === 'checkout' ? 'Checkout' : 'Your cart'}
            {step === 'bag' && cartCount > 0 && <span className="ml-2 align-middle font-sans text-sm font-normal text-muted">{plural(cartCount, 'item')}</span>}
          </h2>
          <button onClick={close} className="icon-btn -mr-1 hover:bg-sand" aria-label="Close cart"><X className="h-5 w-5" /></button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-sand"><ShoppingBag className="h-7 w-7 text-muted" /></span>
            <p className="mt-5 font-display text-[26px] font-semibold">Your cart is empty</p>
            <p className="mt-1.5 text-sm text-muted">Add a piece you like and it will wait here.</p>
            <button onClick={() => { close(); onShop(); }} className="btn-dark mt-6">Browse the collection</button>
          </div>
        ) : step === 'bag' ? (
          <>
            <ul data-scroll className="flex-1 divide-y divide-line overflow-y-auto px-4 sm:px-5">
              {lines.map((l) => (
                <li key={l.id} className="flex gap-3.5 py-4">
                  <div className="relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-xl bg-sand">
                    <ProductImage src={l.p.image} alt="" sizes="84px" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start gap-2">
                      <p className="line-clamp-2 flex-1 text-[14.5px] font-medium leading-snug">{l.p.title}</p>
                      <button onClick={() => changeQty(l.id, -l.qty)} className="-mr-2 -mt-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-sand hover:text-[#9b2c1f]" aria-label={`Remove ${l.p.title}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-muted tabular">{money(unitPrice(l.p))} each</p>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-center rounded-full border border-line bg-white">
                        <button onClick={() => changeQty(l.id, -1)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-sand" aria-label="One less"><Minus className="h-3.5 w-3.5" /></button>
                        <span className="w-7 text-center text-sm font-semibold tabular" aria-live="polite">{l.qty}</span>
                        <button onClick={() => changeQty(l.id, 1)} disabled={l.qty >= l.p.stock} className="grid h-10 w-10 place-items-center rounded-full hover:bg-sand disabled:opacity-30" aria-label="One more"><Plus className="h-3.5 w-3.5" /></button>
                      </div>
                      <p className="font-semibold tabular">{money(unitPrice(l.p) * l.qty)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="shrink-0 border-t border-line bg-white px-4 pt-4 pb-safe sm:px-5">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted">Total</span>
                <span className="text-xl font-semibold tabular">{money(cartTotal)}</span>
              </div>
              <button onClick={() => setStep('checkout')} className="btn-dark mt-3 w-full">Continue to delivery details</button>
              <p className="mt-2.5 text-center text-xs text-muted">Cash on Delivery, bKash or Nagad</p>
            </div>
          </>
        ) : (
          <form onSubmit={placeOrder} className="flex min-h-0 flex-1 flex-col">
            <div data-scroll className="flex-1 space-y-7 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-5">
              <button type="button" onClick={() => setStep('bag')}
                className="flex w-full items-center justify-between rounded-xl border border-line bg-white px-4 py-3 text-left text-sm hover:border-ink/30">
                <span>{plural(cartCount, 'item')} <span className="text-muted">· Edit</span></span>
                <span className="font-semibold tabular">{money(cartTotal)}</span>
              </button>

              <fieldset className="space-y-4">
                <legend className="mb-3 text-[13px] font-semibold uppercase tracking-[0.14em] text-muted">Delivery details</legend>
                <div>
                  <label htmlFor="co-name" className="label">Full name</label>
                  <input id="co-name" required autoComplete="name" className="field" value={form.name} onChange={set('name')} />
                </div>
                <div>
                  <label htmlFor="co-phone" className="label">Phone number</label>
                  <input id="co-phone" required type="tel" inputMode="tel" autoComplete="tel" className="field" placeholder="017XXXXXXXX" value={form.phone} onChange={set('phone')} />
                  <p className="hint">We call this number to confirm your order.</p>
                </div>
                <div>
                  <label htmlFor="co-address" className="label">Address</label>
                  <textarea id="co-address" required autoComplete="street-address" rows={3} className="field" placeholder="House, road, area" value={form.address} onChange={set('address')} />
                </div>
                <div>
                  <label htmlFor="co-city" className="label">City</label>
                  <input id="co-city" required autoComplete="address-level2" className="field" value={form.city} onChange={set('city')} />
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-3 text-[13px] font-semibold uppercase tracking-[0.14em] text-muted">Payment</legend>
                <div className="space-y-2.5">
                  {payments.map((m) => {
                    const Icon = METHOD_ICON[m] || Smartphone;
                    const on = form.payment === m;
                    return (
                      <label key={m} className={`flex cursor-pointer items-start gap-3.5 rounded-xl border bg-white p-4 transition-colors ${on ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/30'}`}>
                        <input type="radio" name="payment" value={m} checked={on} onChange={() => setForm({ ...form, payment: m })} className="sr-only" />
                        <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-ink' : 'border-line'}`}>
                          {on && <span className="h-2.5 w-2.5 rounded-full bg-ink" />}
                        </span>
                        <span className="flex-1">
                          <span className="flex items-center gap-2 font-medium"><Icon className="h-4 w-4 text-gold-deep" />{m}</span>
                          <span className="mt-0.5 block text-[13px] leading-snug text-muted">{describe(m)}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>

                {manual && (
                  <div className="mt-4 space-y-3 rounded-xl border border-gold/50 bg-[#fbf6ea] p-4">
                    <p className="text-sm leading-relaxed">
                      Send <b className="tabular">{money(cartTotal)}</b> to this {form.payment} number:
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 break-all rounded-lg bg-white px-3 py-2.5 font-mono text-[15px] font-semibold tracking-wide ring-1 ring-line">{manualNumbers[form.payment]}</span>
                      <button type="button" onClick={copyNumber} className="btn-line btn-sm min-h-[44px]">
                        {copied ? <><Check className="h-4 w-4" /> Copied</> : <><Copy className="h-4 w-4" /> Copy</>}
                      </button>
                    </div>
                    <div>
                      <label htmlFor="co-trx" className="label">Transaction ID</label>
                      <input id="co-trx" required className="field font-mono uppercase tracking-wide" placeholder="e.g. 8N7A6D5C4B" value={form.trx} onChange={set('trx')} />
                      <p className="hint">You get it by SMS after sending. We check it before shipping.</p>
                    </div>
                  </div>
                )}
                {online && (
                  <p className="mt-4 rounded-xl border border-gold/50 bg-[#fbf6ea] p-4 text-sm leading-relaxed">
                    You will be taken to {form.payment} to pay <b className="tabular">{money(cartTotal)}</b> securely, then brought back here with your receipt.
                  </p>
                )}
              </fieldset>
            </div>

            <div className="shrink-0 border-t border-line bg-white px-4 pt-4 pb-safe sm:px-5">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted">To pay</span>
                <span className="text-xl font-semibold tabular">{money(cartTotal)}</span>
              </div>
              <button disabled={busy} className="btn-gold mt-3 w-full">
                {!busy && <Lock className="h-4 w-4" />}
                {busy ? 'Please wait…' : !session ? 'Sign in to place order' : online ? `Proceed to ${form.payment}` : 'Place order'}
              </button>
              {!session && <p className="mt-2.5 text-center text-xs text-muted">Sign in with Google or your phone. Your cart stays as it is.</p>}
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
