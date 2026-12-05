// Customer accounts for the static shop pages: sign in (Google or phone code), the account menu,
// and the signed-in session that My orders uses. Same Supabase project and sign-in as the merchant portal,
// so one sign-in works on both. Nothing here creates orders or payments.
import {escapeHtml} from '/catalogue-data.js?v=category-covers-1';
import {loadAuthOptions,signInReturnUrl} from '/auth-options.js';
import {fetchWithTimeout} from '/requests.js';

let clientPromise;
let configPromise;
const getConfig=()=>configPromise??=fetchWithTimeout('/public-config.json').then(r=>{if(!r.ok)throw new Error('Could not load settings');return r.json();}).catch(error=>{configPromise=undefined;throw error;});
export function getClient() {
  clientPromise ??= Promise.all([
    import('/vendor/supabase.js'),
    getConfig(),
  ]).then(([{createClient},config]) => createClient(config.supabaseUrl,config.supabaseAnonKey,{global:{fetch:fetchWithTimeout}})).catch(error=>{clientPromise=undefined;throw error;});
  return clientPromise;
}

export const isStaff = role => ['developer','owner','merchant','ta'].includes(role);
// 01XXXXXXXXX, 8801XXXXXXXXX or +8801XXXXXXXXX -> +8801XXXXXXXXX (same rule as the original shop)
export function toE164(value) {
  const d = String(value).replace(/[\s-]/g,'');
  if(d.startsWith('+')) return d;
  if(d.startsWith('880')) return `+${d}`;
  if(d.startsWith('0')) return `+88${d}`;
  return `+880${d}`;
}

const listeners = new Set();
let state = {ready:false,session:null,role:null};
export const onAccount = fn => {listeners.add(fn);fn(state);return () => listeners.delete(fn);};
const publish = next => {state = {...state,...next};listeners.forEach(fn => fn(state));};
const identity = s => s?.user?.email || (s?.user?.phone ? '+' + String(s.user.phone).replace(/^\+/,'') : '');

async function loadRole(client,session) {
  if(!session) return null;
  const {data} = await client.from('profiles').select('role').eq('id',session.user.id).maybeSingle();
  return data?.role || 'customer';
}

let started = false;
export async function startAccount() {
  if(started) return;
  started = true;
  try {
    const client = await getClient();
    const {data:{session}} = await client.auth.getSession();
    publish({ready:true,session,role:await loadRole(client,session),offline:false});
    client.auth.onAuthStateChange((_event,next) => {
      if(next?.user?.id === state.session?.user?.id) {publish({session:next});return;}
      publish({session:next,role:null});
      if(next) closeSignIn();
      // Supabase invokes this callback while holding its auth lock. Read the profile afterwards.
      if(next) setTimeout(()=>loadRole(client,next).then(role=>{if(state.session?.user?.id===next.user.id)publish({role});}).catch(()=>{}),0);
    });
  } catch {
    started=false;
    publish({ready:true,session:null,role:null,offline:true});
  }
}

/* ---------------- sign-in dialog ---------------- */
let dialog;
let authOptions;
function buildDialog() {
  dialog = document.createElement('dialog');
  dialog.className = 'auth-dialog';
  dialog.setAttribute('aria-labelledby','auth-title');
  document.body.append(dialog);
  dialog.addEventListener('click',event => {if(event.target === dialog) dialog.close();});
  dialog.addEventListener('submit',onSubmit);
  dialog.addEventListener('click',onClick);
}

function render(step,phone = '') {
  dialog.innerHTML = `<button class="close-button" data-close-auth aria-label="Close sign in">×</button>
  <div class="auth-body">
    <img class="auth-mark" src="/assets/sir-mark.webp" alt="" width="52" height="52">
    <h2 id="auth-title">${step === 'code' ? 'Enter your code' : 'Sign in to SIR Lifestyle'}</h2>
    <p class="auth-lead">${step === 'code' ? `We sent a 6-digit code to <b>${escapeHtml(phone)}</b>.` : step==='email-sent' ? `Check <b>${escapeHtml(phone)}</b> for your sign-in link.` : 'See your orders and keep your details in one place.'}</p>
    ${step === 'loading' ? '<p role="status">Loading sign-in options…</p>' : step==='unavailable' ? '<p role="alert">Sign-in is temporarily unavailable. Please try again.</p>' : step==='email-sent' ? '<p>Open the link in your email to finish signing in.</p><button class="auth-link" type="button" data-change-number>Use a different email</button>' : step === 'code' ? `
      <form data-form="verify" class="auth-form">
        <label for="auth-code">Code</label>
        <input id="auth-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required>
        <button class="button primary" type="submit">Sign in</button>
        <button class="auth-link" type="button" data-change-number>Use a different number</button>
      </form>` : `
      <button class="auth-google" type="button" data-google${authOptions?.google ? '' : ' aria-disabled="true" aria-describedby="auth-google-note"'}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A12 12 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>Continue with Google</button>
      ${authOptions?.google ? '' : '<p class="auth-note" id="auth-google-note">Google sign-in is being switched on for the new shop. Until then, use another option below.</p>'}
      ${authOptions?.email || authOptions?.phone ? `<p class="auth-or"><span>or use your ${authOptions?.email ? 'email' : 'phone'}</span></p>` : ''}
      ${authOptions?.email?`${authOptions.emailTeamOnly?'<p class="auth-lead">Email sign-in is currently available to shop team accounts.</p>':''}<form data-form="email" class="auth-form"><label for="auth-email">Email address</label><input id="auth-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required><button class="button primary" type="submit">Email me a sign-in link</button></form>`:''}
      ${authOptions?.phone?`${authOptions.email?'<p class="auth-or"><span>or use your phone</span></p>':''}
      <form data-form="phone" class="auth-form">
        <label for="auth-phone">Mobile number</label>
        <input id="auth-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX" value="${escapeHtml(phone)}" required>
        <button class="button primary" type="submit">Send code</button>
      </form>`:''}
      `}
    <p class="auth-error" role="alert" hidden></p>
  </div>`;
  dialog.querySelector('input')?.focus();
}

const showError = message => {const el = dialog.querySelector('.auth-error');el.textContent = message;el.hidden = !message;};
const busy = (form,on) => form?.querySelectorAll('button,input').forEach(el => {el.disabled = on;});
let pendingPhone = '';

async function onSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const client = await getClient();
  busy(form,true);showError('');
  try {
    if(form.dataset.form === 'email') {
      const email=form.email.value.trim();
      const {error}=await client.auth.signInWithOtp({email,options:{emailRedirectTo:signInReturnUrl(location)}});
      if(error) throw error;
      render('email-sent',email);
    } else if(form.dataset.form === 'phone') {
      pendingPhone = toE164(form.phone.value);
      const {error} = await client.auth.signInWithOtp({phone:pendingPhone});
      if(error) throw error;
      render('code',pendingPhone);
    } else {
      const {error} = await client.auth.verifyOtp({phone:pendingPhone,token:form.code.value.trim(),type:'sms'});
      if(error) throw error;
    }
  } catch(error) {
    showError(error.message || 'Something went wrong. Please try again.');
  } finally {busy(form,false);}
}

async function onClick(event) {
  if(event.target.closest('[data-close-auth]')) {dialog.close();return;}
  if(event.target.closest('[data-change-number]')) {render('phone',pendingPhone);return;}
  const google = event.target.closest('[data-google]');
  if(google) {
    if(google.getAttribute('aria-disabled') === 'true') {dialog.querySelector('#auth-google-note')?.classList.remove('m-nudge');void google.offsetWidth;dialog.querySelector('#auth-google-note')?.classList.add('m-nudge');return;}
    const client = await getClient();
    const {error} = await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:signInReturnUrl(location)}});
    if(error) showError(error.message);
  }
}

export async function openSignIn() {
  if(!dialog) buildDialog();
  // switching tabs replaces the page, which takes the window with it; put it back
  else if(!dialog.isConnected) document.body.append(dialog);
  render('loading');
  dialog.showModal();
  if(!started)void startAccount();
  try {authOptions=await loadAuthOptions(await getConfig());if(dialog.open)render('phone',pendingPhone);}
  catch {if(dialog.open)render('unavailable');}
}
export function closeSignIn() {if(dialog?.open) dialog.close();}

export async function signOut() {
  const client = await getClient();
  await client.auth.signOut();
}

/* ---------------- header account control, menu links, phone bar ---------------- */
let mounted;
export function mountAccountUi() {
  // the shop can swap pages without reloading; the previous page's listeners end here
  mounted?.abort();
  mounted = new AbortController();
  const {signal} = mounted;

  const actions = document.querySelector('.header-actions');
  let wrap = actions?.querySelector('.account');
  if(!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'account';
    actions?.prepend(wrap);
  }

  const dock = document.querySelector('.mobile-dock');
  let dockItem = dock?.querySelector('.dock-account');
  if(!dockItem) {
    dockItem = document.createElement('button');
    dockItem.type = 'button';
    dockItem.className = 'dock-account';
    dockItem.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>Account</span>';
    dock?.insertBefore(dockItem,dock.querySelector('[data-open-bag]'));
  }
  dock?.classList.add('has-account');
  dockItem?.removeAttribute('aria-current');
  if(location.pathname.startsWith('/orders')) {dock?.querySelectorAll('[aria-current]').forEach(a => a.removeAttribute('aria-current'));dockItem?.setAttribute('aria-current','page');}
  if(dockItem) dockItem.onclick = () => state.session ? (window.__softNav ? window.__softNav('/orders/') : location.assign('/orders/')) : openSignIn();

  const closeMenu = () => {wrap.querySelector('.account-menu')?.setAttribute('hidden','');wrap.querySelector('[aria-expanded]')?.setAttribute('aria-expanded','false');};
  document.addEventListener('click',event => {if(!wrap.contains(event.target)) closeMenu();},{signal});
  document.addEventListener('keydown',event => {if(event.key === 'Escape') closeMenu();},{signal});

  // until the sign-in library has loaded, guess from the saved session so the header never jumps
  let remembered = false;
  try {remembered = Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k));} catch {}
  const off = onAccount(({ready,session,role}) => {
    if(!ready) {
      wrap.innerHTML = remembered
        ? '<span class="account-trigger is-placeholder" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></span>'
        : '<button class="account-signin" type="button" aria-label="Sign in"><svg class="signin-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>Sign in</span></button>';
      wrap.querySelector('button')?.addEventListener('click',openSignIn);
      dockItem.querySelector('span').textContent = remembered ? 'Orders' : 'Sign in';
      return;
    }
    dockItem.querySelector('span').textContent = session ? 'Orders' : 'Sign in';
    if(!session) {
      wrap.innerHTML = '<button class="account-signin" type="button" aria-label="Sign in"><svg class="signin-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>Sign in</span></button>';
      wrap.firstChild.addEventListener('click',openSignIn);
      return;
    }
    wrap.innerHTML = `<button class="account-trigger" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Account"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></button>
    <div class="account-menu" hidden>
      <p class="account-who"><span>Signed in as</span><b>${escapeHtml(identity(session))}</b>${isStaff(role) ? `<small>${escapeHtml(role === 'ta' ? 'TA' : role)}</small>` : ''}</p>
      <a href="/orders/"${location.pathname.startsWith('/orders') ? ' aria-current="page"' : ''}>My orders</a>
      ${isStaff(role) ? '<a href="/merchant-portal/">Merchant portal</a>' : ''}
      <button type="button" class="account-signout">Sign out</button>
    </div>`;
    const trigger = wrap.querySelector('.account-trigger');
    trigger.addEventListener('click',() => {
      const menu = wrap.querySelector('.account-menu');
      const opening = menu.hasAttribute('hidden');
      menu.toggleAttribute('hidden',!opening);
      trigger.setAttribute('aria-expanded',String(opening));
    });
    wrap.querySelector('.account-signout').addEventListener('click',async () => {closeMenu();await signOut();});
  });
  signal.addEventListener('abort',off);
}
