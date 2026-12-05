import {loadCatalogue, escapeHtml, safeImage,imageAttrs} from '/catalogue-data.js?v=webp-1';
import {getClient, onAccount, openSignIn} from '/account.js?v=category-covers-1';
import {BAG_KEY, checkoutLines, money, normalizeDelivery, deliveryError, CASH, cashOrderRequest, checkoutAttemptKey, clearCheckoutAttempt, bagWithout, orderingClosed} from '/checkout-model.js?v=security-1';
import {showCatalogueError} from '/catalogue-error.js';

const pageSession=window.__page;
async function startCheckout(){
const root = document.querySelector('#checkout-root');
const products = await loadCatalogue();
if(pageSession?.signal.aborted)return;
function readBag() {
  try {const saved=JSON.parse(localStorage.getItem(BAG_KEY)||'{}');if(saved && typeof saved==='object' && !Array.isArray(saved))return saved;} catch {}
  return {};
}
let cart = checkoutLines(products, readBag());
let lines = [...cart.ready, ...cart.pending, ...cart.unavailable];
const methods = [
  {id:'cod', name:CASH, icon:'৳', text:'Pay in cash when your order arrives', color:'#8a6a2e', live:true},
  {id:'bkash', name:'bKash', icon:'b', text:'Mobile wallet · coming soon', color:'#c22261'},
  {id:'nagad', name:'Nagad', icon:'n', text:'Mobile wallet · coming soon', color:'#ca5127'},
  {id:'card', name:'Card', icon:'▰', text:'Debit or credit card · coming soon', color:'#383e43'},
];
let method = 'cod', step = 0;
// Cash on Delivery orders go to the shop's database. ordering: checking | open | closed
let ordering = 'checking', session = null, placing = false, rerender = () => {};
const placedId = new URLSearchParams(location.search).get('placed');
const isCash = () => methods.find(m => m.id === method)?.live;
let delivery = {name:'', phone:'', region:'', city:'', address:'', notes:''};
const regionName = value => value === 'dhaka' ? 'Inside Dhaka city' : 'Outside Dhaka city';
const field = (key, label, attributes = '', wide = false) => `<label class="checkout-field${wide ? ' wide' : ''}">${label}<input name="${key}" value="${escapeHtml(delivery[key])}" ${attributes}></label>`;
const emptyMessage = '<section class="checkout-panel checkout-empty"><span class="eyebrow">LET’S FIND YOUR NEXT FAVOURITE</span><h2>Your cart is empty.</h2><p>Add something you like, then come back here to order it.</p><a class="button primary" href="/catalogue/">Explore the catalogue</a></section>';

function summary() {
  const units=lines.reduce((n,l)=>n+(Number.isInteger(l.qty)?l.qty:0),0);
  return `<aside class="checkout-panel checkout-summary" aria-labelledby="summary-title"><span class="eyebrow">A GOOD CHOICE, EVERY DAY</span><h2 id="summary-title">Your order</h2><p>${units} ${units===1?'item':'items'} in your cart</p>
    <ul class="checkout-lines">${lines.map(l => `<li class="checkout-line"><img src="${escapeHtml(safeImage(l.product?.image))}"${imageAttrs(l.product?.image,'64px')} alt=""><div><h3>${escapeHtml(l.product?.name || 'Unavailable product')}</h3><p>Quantity ${escapeHtml(l.qty)}${l.product?.category ? ' · ' + escapeHtml(l.product.category) : ''}</p></div><b>${cart.pending.includes(l) ? 'Price needed' : cart.unavailable.includes(l) ? 'Unavailable' : money(l.product.price*l.qty)}</b></li>`).join('')}</ul>
    <dl class="checkout-totals"><div><dt>${cart.pending.length || cart.unavailable.length ? 'Priced items subtotal' : 'Items subtotal'}</dt><dd>${cart.ready.length ? money(cart.subtotal) : 'To be confirmed'}</dd></div><div><dt>Delivery charge</dt><dd>To be confirmed</dd></div><div class="checkout-total"><dt>Total payable</dt><dd>Not finalized</dd></div></dl>
    ${cart.pending.length || cart.unavailable.length ? '<p class="checkout-alert">Some items need price or availability confirmation. Their prices are not included in the subtotal.</p>' : ''}
    <p class="checkout-note">All prices are in Bangladeshi taka. Delivery charges will appear here once set by the shop.</p><a class="checkout-edit-cart" href="/catalogue/#cart">Edit your cart</a></aside>`;
}

function deliveryStep() {
  return `<form id="delivery-form" class="checkout-panel"><h2 tabindex="-1" id="checkout-step-title">Delivery details</h2>${cart.pending.length ? `<p class="checkout-alert">Confirm your item prices with SIR Lifestyle before filling in your delivery details. <a href="${escapeHtml(cart.pending[0].product?.sourceUrl || 'https://www.instagram.com/sirlifestyle.bd/')}" target="_blank" rel="noopener noreferrer">Confirm prices on Instagram</a></p>` : ''}<div class="checkout-fields">
    ${field('name','Full name','autocomplete="shipping name" required minlength="2" maxlength="100" placeholder="Recipient’s full name"')}
    <label class="checkout-field">Mobile number<input name="phone" type="tel" inputmode="tel" autocomplete="shipping tel" required maxlength="20" value="${escapeHtml(delivery.phone)}" placeholder="01XXXXXXXXX"><small>Use a Bangladesh mobile number.</small></label>
    <label class="checkout-field">Delivery area<select name="region" required><option value="">Choose your area</option><option value="dhaka"${delivery.region==='dhaka'?' selected':''}>Inside Dhaka city</option><option value="outside"${delivery.region==='outside'?' selected':''}>Outside Dhaka city</option></select></label>
    ${field('city','District / city','autocomplete="shipping address-level2" required minlength="2" maxlength="80" placeholder="e.g. Dhaka"')}
    <label class="checkout-field wide">Full delivery address<textarea name="address" autocomplete="shipping street-address" required minlength="10" maxlength="500" placeholder="House / flat, road, area and nearest landmark">${escapeHtml(delivery.address)}</textarea></label>
    <label class="checkout-field wide">Delivery notes <span class="checkout-optional">Optional</span><textarea name="notes" maxlength="500" placeholder="Anything helpful for the delivery team">${escapeHtml(delivery.notes)}</textarea></label>
    </div><p class="checkout-alert checkout-error" id="delivery-error" tabindex="-1" role="alert" hidden></p><div class="checkout-actions"><a class="checkout-back" href="/catalogue/">Back to shopping</a><button class="button primary" type="submit">Continue to payment</button></div><p class="checkout-note">Your delivery details stay on this page until you place your order.</p></form>`;
}

function paymentNote() {
  return isCash()
    ? 'Pay in cash when your order arrives. The shop calls to confirm your order and the delivery charge before sending it.'
    : 'This payment option is a preview. No wallet connection, card details or payment is collected. Choose Cash on Delivery to order now.';
}

function placeOrderBlock() {
  if (!isCash()) return '<p class="checkout-alert">This payment option is a preview. Choose Cash on Delivery to place your order now.</p><button class="button primary checkout-place-order" type="button" disabled aria-describedby="checkout-submit-note">Place order</button><p class="checkout-note" id="checkout-submit-note">No order is created and no payment is taken.</p>';
  if (!cart.ready.length) return '<p class="checkout-alert">The items in your cart need their prices confirmed by the shop before they can be ordered.</p><button class="button primary checkout-place-order" type="button" disabled>Place order</button><p class="checkout-note">Your cart is saved.</p>';
  if (ordering === 'closed') return '<p class="checkout-alert">Online ordering is being switched on. Your cart is saved, so you can order as soon as it opens.</p><button class="button primary checkout-place-order" type="button" disabled>Ordering opens soon</button><p class="checkout-note">No order has been created.</p>';
  const leftOut = cart.pending.length || cart.unavailable.length ? ' Items waiting for a price or out of stock stay in your cart.' : '';
  const label = placing ? 'Placing your order…' : ordering === 'checking' ? 'Place order' : !session ? 'Sign in to place order' : `Place order · ${money(cart.subtotal)}`;
  return `<p class="checkout-alert">You pay <b>${money(cart.subtotal)}</b> plus the delivery charge in cash when your order arrives. The shop calls ${escapeHtml(delivery.phone)} to confirm first.${leftOut}</p><p class="checkout-alert checkout-error" id="order-error" role="alert" hidden></p><button class="button primary checkout-place-order is-live" type="button" data-place-order${placing || ordering === 'checking' ? ' disabled' : ''}>${label}</button><p class="checkout-note">Prices and stock are checked again when you place the order.</p>`;
}

function paymentStep() {
  return `<section class="checkout-panel"><h2 tabindex="-1" id="checkout-step-title">Choose how to pay.</h2><p>Select a payment method to preview your order.</p><fieldset class="checkout-payment-list"><legend class="sr-only">Payment method</legend>${methods.map(m=>`<label class="checkout-payment-choice${method===m.id?' is-selected':''}"><input type="radio" name="payment" value="${m.id}"${method===m.id?' checked':''}><span class="checkout-method-icon" style="--method-color:${m.color}" aria-hidden="true">${m.icon}</span><span><strong>${m.name}</strong><small>${m.text}</small></span><span class="checkout-radio" aria-hidden="true"></span></label>`).join('')}</fieldset><p class="checkout-alert" id="payment-note">${paymentNote()}</p><div class="checkout-actions"><button class="checkout-text-button" type="button" data-step="0">Back to delivery</button><button class="button primary" type="button" data-step="2">Review order</button></div></section>`;
}

function reviewStep() {
  return `<section class="checkout-panel"><h2 tabindex="-1" id="checkout-step-title">One last look.</h2><p>Review your details and chosen payment method.</p><div class="checkout-review-block"><div class="checkout-review-heading"><h3>Delivery details</h3><button type="button" class="checkout-text-button" data-step="0">Edit</button></div><strong>${escapeHtml(delivery.name)}</strong><p>${escapeHtml(delivery.phone)}<br>${escapeHtml(delivery.address)}<br>${escapeHtml(delivery.city)} · ${regionName(delivery.region)}${delivery.notes ? '<br><span class="checkout-review-note">Note: ' + escapeHtml(delivery.notes) + '</span>' : ''}</p></div><div class="checkout-review-block"><div class="checkout-review-heading"><h3>Payment method</h3><button type="button" class="checkout-text-button" data-step="1">Edit</button></div><strong>${methods.find(m=>m.id===method).name}</strong><p>${isCash() ? 'Pay in cash when your order arrives.' : 'Payment is not enabled yet.'}</p></div>${placeOrderBlock()}<button class="checkout-text-button" type="button" data-step="1">Back to payment</button></section>`;
}

if (placedId) {
  showPlaced();
} else if (!lines.length) {
  root.innerHTML = emptyMessage;
} else {
  root.innerHTML = `<div class="checkout-layout"><div><div class="checkout-panel checkout-account" id="checkout-account"><div><h2>Your account</h2><p>Sign in to place your order.</p></div><button class="button secondary" type="button" data-checkout-sign-in>Sign in</button></div><nav class="checkout-progress" aria-label="Checkout progress">${['Delivery','Payment','Review'].map((label,i)=>`<button type="button" data-step="${i}"${i===0?' aria-current="step"':''}><span aria-hidden="true">${i+1}</span>${label}</button>`).join('')}</nav><div id="checkout-step"></div></div>${summary()}</div>`;
  const stepRoot = root.querySelector('#checkout-step');
  rerender = () => renderStep();
  function renderStep(focus = false) {
    stepRoot.innerHTML = [deliveryStep, paymentStep, reviewStep][step]();
    root.querySelectorAll('.checkout-progress button').forEach((b,i)=>{if(i===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
    if(focus) {
      const title=root.querySelector('#checkout-step-title');
      title?.focus({preventScroll:true});
      title?.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  function captureDelivery() {
    const form = root.querySelector('#delivery-form');
    if (!form) return true;
    delivery = normalizeDelivery(Object.fromEntries(new FormData(form)));
    const error = deliveryError(delivery);
    const alert = root.querySelector('#delivery-error');
    alert.textContent = error;
    alert.hidden = !error;
    if(error) {form.reportValidity();if(form.checkValidity())alert.focus();return false;}
    return true;
  }
  root.addEventListener('submit', event => {event.preventDefault();if(captureDelivery()){step=1;renderStep(true);}});
  root.addEventListener('click', event => {
    if(event.target.closest('[data-checkout-sign-in]')) {openSignIn();return;}
    if(event.target.closest('[data-place-order]')) {placeOrder();return;}
    const target = event.target.closest('[data-step]');
    if(!target)return;
    const next = Number(target.dataset.step);
    if(next===step)return;
    if(step===0 && next>0 && !captureDelivery())return;
    step=next;renderStep(true);
  });
  root.addEventListener('change', event => {
    if(event.target.name==='payment') {
      method=event.target.value;
      root.querySelectorAll('.checkout-payment-choice').forEach(label=>label.classList.toggle('is-selected',label.querySelector('input').checked));
      const note=root.querySelector('#payment-note');
      if(note)note.textContent=paymentNote();
    }
  });
  renderStep();
  function refreshCart() {
    cart=checkoutLines(products,readBag());
    lines=[...cart.ready,...cart.pending,...cart.unavailable];
    const layout=root.querySelector('.checkout-layout');
    layout.style.display=lines.length ? '' : 'none';
    if(!lines.length) {
      if(!root.querySelector('.checkout-empty'))root.insertAdjacentHTML('afterbegin',emptyMessage);
      return;
    }
    root.querySelector('.checkout-empty')?.remove();
    root.querySelector('.checkout-summary').outerHTML=summary();
    if(step===2 && !placing)renderStep();
  }
  window.addEventListener('sir:bag-change',refreshCart,{signal:window.__page.signal});
  window.addEventListener('storage',event=>{if(event.key===BAG_KEY)refreshCart();},{signal:window.__page.signal});
  const off=onAccount(state=>{
    session=state.session;
    if(step===2 && !placing)renderStep();
    const account=root.querySelector('#checkout-account');
    account.innerHTML=session?`<div><h2>You’re signed in</h2><p>${escapeHtml(session.user.email || session.user.phone || 'Your SIR Lifestyle account')}</p></div><a class="checkout-back" href="/orders/">My orders</a>`:'<div><h2>Have an account?</h2><p>Sign in before filling your details, so you can place your order and follow it in My orders.</p></div><button class="button secondary" type="button" data-checkout-sign-in>Sign in</button>';
  });
  window.__page.signal.addEventListener('abort',off);
  checkOrdering();
}

// Is ordering open yet? Asking with an empty order never creates anything: without the shop's
// database update the function is missing; with it, an empty cart is simply refused.
async function checkOrdering() {
  try {
    const client = await getClient();
    const {error} = await client.rpc('place_order', {p_items:[], p_shipping:{}, p_payment_method:CASH, p_payment_details:{}});
    ordering = orderingClosed(error) ? 'closed' : 'open';
  } catch {ordering = 'open';} // a connection problem shows up when ordering instead
  if (step === 2 && !placing && !window.__page.signal.aborted) rerender();
}

async function placeOrder() {
  if (placing) return;
  if (!session) {openSignIn();return;}
  cart = checkoutLines(products, readBag());
  lines = [...cart.ready, ...cart.pending, ...cart.unavailable];
  if (!cart.ready.length) {rerender();return;}
  placing = true;rerender();
  try {
    const client = await getClient();
    let storage;
    try{storage=sessionStorage;}catch{}
    const key=await checkoutAttemptKey(cart.ready,delivery,session.user.id,storage);
    const {data, error} = await client.rpc('place_order', cashOrderRequest(cart.ready, delivery,key));
    if (error) throw error;
    clearCheckoutAttempt(storage);
    try {localStorage.setItem(BAG_KEY, JSON.stringify(bagWithout(readBag(), cart.ready)));} catch {}
    const to = `/checkout/?placed=${encodeURIComponent(data)}`;
    if (window.__softNav) window.__softNav(to, {replace:true});else location.replace(to);
  } catch (error) {
    placing = false;
    if (orderingClosed(error)) ordering = 'closed';
    rerender();
    const alert = root.querySelector('#order-error');
    if (alert && ordering !== 'closed') {alert.textContent = error?.message || 'Your order could not be placed. Please try again.';alert.hidden = false;}
  }
}

// After ordering: the confirmation, read back from the customer's own orders
function showPlaced() {
  root.innerHTML = '<section class="checkout-panel checkout-placed"><p role="status">Loading your order…</p></section>';
  let shown = false;
  const offPlaced = onAccount(state => {if (state.ready && !shown) {shown = true;renderPlaced(state.session);}});
  window.__page.signal.addEventListener('abort', offPlaced);
}

async function renderPlaced(signedIn) {
  let order = null;
  if (signedIn) {
    try {const client = await getClient();({data:order} = await client.from('orders').select('*').eq('id', placedId).maybeSingle());} catch {}
  }
  if (window.__page.signal.aborted) return;
  const ship = order?.shipping_address || {};
  const items = order?.items || [];
  root.innerHTML = `<section class="checkout-panel checkout-placed" aria-labelledby="placed-title">
    <span class="checkout-placed-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span>
    <span class="eyebrow">ORDER PLACED</span>
    <h2 id="placed-title" tabindex="-1">Thank you${ship.name ? ', ' + escapeHtml(String(ship.name).split(' ')[0]) : ''}.</h2>
    <p class="checkout-placed-id">Order <b>${escapeHtml(placedId)}</b></p>
    <p>${order ? `Pay <b>${money(order.total)}</b> plus the delivery charge in cash when it arrives. ` : ''}We’ll call ${ship.phone ? `<b>${escapeHtml(ship.phone)}</b>` : 'you'} to confirm your order and the delivery charge.</p>
    ${items.length ? `<ul class="checkout-placed-items">${items.map(i => `<li><span>${escapeHtml(i.title || 'Item')} <small>× ${escapeHtml(i.qty)}</small></span><b>${money(Number(i.price) * Number(i.qty))}</b></li>`).join('')}</ul>` : ''}
    ${ship.address ? `<p class="checkout-placed-address"><span>Delivering to</span>${escapeHtml(ship.address)}${ship.city ? ', ' + escapeHtml(ship.city) : ''}${ship.region ? ' · ' + escapeHtml(ship.region) : ''}</p>` : ''}
    <div class="checkout-placed-actions"><a class="button primary" href="/orders/">Track this order</a><a class="checkout-back" href="/catalogue/">Continue shopping</a></div>
  </section>`;
  root.querySelector('#placed-title')?.focus({preventScroll:true});
}
}
startCheckout().catch(()=>{if(!pageSession?.signal.aborted)showCatalogueError();});
