// My orders: the signed-in customer's own orders, read from the same database as the original shop.
// Read only. Nothing here places, pays for or changes an order.
import {loadCatalogue,escapeHtml,safeImage,imageAttrs} from '/catalogue-data.js?v=webp-1';
import {getClient,onAccount,openSignIn} from '/account.js?v=category-covers-1';
import {money} from '/checkout-model.js?v=security-1';

const root = document.querySelector('#orders-root');
const STEPS = ['Order Placed','Confirmed','Shipped','Delivered'];
const CLOSED = ['Delivered','Cancelled'];
const when = d => {try {return new Date(d).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});} catch {return '';}};
const plural = (n,one,many = one + 's') => `${n} ${n === 1 ? one : many}`;
let products = [];
loadCatalogue().then(list => {products = list;}).catch(() => {});

function tracker(status) {
  if(status === 'Cancelled') return '<p class="order-cancelled">This order was cancelled.</p>';
  const at = Math.max(0,STEPS.indexOf(status));
  return `<ol class="order-steps" aria-label="Status: ${escapeHtml(status || 'Order Placed')}">${STEPS.map((s,i) => `<li class="${i <= at ? 'done' : ''}${i === at ? ' now' : ''}"><span class="dot" aria-hidden="true"></span>${s === 'Order Placed' ? 'Placed' : s}</li>`).join('')}</ol>`;
}

function statusTag(s) {
  const label = {Cancelled:'Cancelled',Delivered:'Delivered',Shipped:'On its way',Confirmed:'Confirmed'}[s] || 'Placed';
  return `<span class="tag ${s === 'Cancelled' ? 'tag-bad' : s === 'Delivered' ? 'tag-good' : ''}">${label}</span>`;
}
function payTag(o) {
  if(o.payment_status === 'Paid') return '<span class="tag tag-good">Paid</span>';
  if(o.payment_method === 'Cash on Delivery') return '<span class="tag">Pay on delivery</span>';
  if(o.payment_details?.trx_id) return '<span class="tag tag-wait">Payment being checked</span>';
  return '<span class="tag tag-wait">Waiting for payment</span>';
}

function photoFor(item) {
  const p = products.find(p => (item.product_id != null && p.databaseId === item.product_id) || (item.title && p.name === item.title));
  return p ? escapeHtml(safeImage(p.image)) : '/assets/sir-mark.webp';
}

function card(o) {
  const items = o.items || [];
  const first = items[0];
  const units = items.reduce((n,i) => n + (Number(i.qty) || 0),0) || items.length;
  const headline = !first ? 'Order' : items.length === 1 ? `${first.title || 'Item'}${first.qty > 1 ? ` × ${first.qty}` : ''}` : `${first.title || 'Item'} + ${plural(items.length - 1,'more item')}`;
  const trx = o.payment_details?.gateway_ref || o.payment_details?.trx_id;
  return `<li class="order-card">
    <div class="order-head">
      <span class="order-photo"><img src="${first ? photoFor(first) : '/assets/sir-mark.webp'}"${imageAttrs(first?photoFor(first):null,'64px')} alt="" loading="lazy">${items.length > 1 ? `<b>+${items.length - 1}</b>` : ''}</span>
      <div class="order-title">
        <h3>${escapeHtml(headline)}</h3>
        <p>Order <span class="order-id">${escapeHtml(o.id)}</span> · ${escapeHtml(when(o.created_at))}</p>
        <div class="order-tags">${statusTag(o.status)}${payTag(o)}</div>
      </div>
      <div class="order-total"><b>${money(o.total)}</b><span>${plural(units,'item')}</span></div>
    </div>
    <div class="order-body">
      ${tracker(o.status)}
      ${items.length > 1 ? `<ul class="order-items">${items.map(i => `<li><img src="${photoFor(i)}"${imageAttrs(photoFor(i),'48px')} alt="" loading="lazy"><span>${escapeHtml(i.title || 'Item')}</span><b>× ${escapeHtml(i.qty ?? '')}</b></li>`).join('')}</ul>` : ''}
      <p class="order-pay">Paying by ${escapeHtml(o.payment_method || '')}${o.payment_status === 'Paid' && trx ? ` · Transaction ID <b>${escapeHtml(trx)}</b>` : ''}</p>
    </div>
  </li>`;
}

const message = (title,text,button = '') => {root.innerHTML = `<div class="orders-empty"><img src="/assets/sir-mark.webp" alt="" width="56" height="56"><h2>${title}</h2><p>${text}</p>${button}</div>`;};

let historyVersion=0;
async function show({ready,session,offline}) {
  const version=++historyVersion;
  if(!ready) {root.innerHTML = '<p class="orders-loading" role="status">Loading your orders…</p>';return;}
  if(offline) {message('Orders are not available right now','Please check your connection and try again.');return;}
  if(!session) {
    message('Sign in to see your orders','Use the Google account or phone number you ordered with.','<button class="button primary" type="button" data-sign-in>Sign in</button>');
    root.querySelector('[data-sign-in]').addEventListener('click',openSignIn);
    return;
  }
  root.innerHTML = '<p class="orders-loading" role="status">Loading your orders…</p>';
  let client;
  try{client=await getClient();}catch{if(version===historyVersion)message('Could not load your orders','Please check your connection and try again.');return;}
  let rows=[];
  async function nextPage(){
    const button=root.querySelector('[data-more-orders]');if(button)button.disabled=true;
    try{
      const {data,error}=await client.from('orders').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false}).order('id',{ascending:false}).range(rows.length,rows.length+19);
      if(version!==historyVersion||window.__page.signal.aborted)return;
      if(error)throw error;
      rows.push(...data);
      if(!rows.length){message('No orders yet','When you order from SIR Lifestyle, you can follow it here.','<a class="button primary" href="/catalogue/">Browse the collection</a>');return;}
      const open=rows.filter(o=>!CLOSED.includes(o.status)),past=rows.filter(o=>CLOSED.includes(o.status));
      const group=(title,list)=>list.length?`<section class="orders-group"><h2>${title} <span>${list.length}</span></h2><ul>${list.map(card).join('')}</ul></section>`:'';
      root.innerHTML=group('In progress',open)+group('Past orders',past)+(data.length===20?'<button class="button secondary" data-more-orders>Load older orders</button>':'');
      root.querySelector('[data-more-orders]')?.addEventListener('click',nextPage);
    }catch{
      if(version!==historyVersion||window.__page.signal.aborted)return;
      if(button){button.disabled=false;button.textContent='Try loading older orders again';}
      else{message('Could not load your orders','Please check your connection and try again.','<button class="button secondary" data-retry-orders>Try again</button>');root.querySelector('[data-retry-orders]').addEventListener('click',nextPage);}
    }
  }
  await nextPage();
}

window.__page ??= new AbortController();
let accountKey;
const off = onAccount(state=>{
  const key=JSON.stringify([state.ready,!!state.offline,state.session?.user?.id||null]);
  if(key!==accountKey){accountKey=key;void show(state);}
});
window.__page.signal.addEventListener('abort',off);
