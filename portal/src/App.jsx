import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import { isStaff, toE164 } from './lib/helpers';
import MerchantPortal from './pages/MerchantPortal';
import AuthModal from './components/AuthModal';
import Toast from './components/Toast';
import InstagramImport from './components/InstagramImport';
import { merchantData } from './lib/merchantData';
import { createTestMerchantData, testMerchant } from './lib/testMerchantData';
import { loadAuthOptions, signInReturnUrl } from '../../dist/auth-options.js';
import publicConfig from './public-config.json';

const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
const sessionKey = 'sir-lifestyle-test-session';

function testSessionStorage() {
  try { return window.sessionStorage; } catch { return undefined; }
}

export default function App() {
  // Production builds never mount the browser-only demonstration account.
  if(import.meta.env.PROD)return <StaffPortal />;
  const [testAvailable, setTestAvailable] = useState(isLocal ? null : false);
  const [testSignedIn, setTestSignedIn] = useState(false);

  useEffect(() => {
    if (!isLocal) return;
    const controller = new AbortController();
    fetch('/_local/merchant-test', { cache: 'no-store', signal: controller.signal })
      .then((response) => {
        if (response.status === 204) {
          try { setTestSignedIn(testSessionStorage()?.getItem(sessionKey) === 'active'); } catch { /* Start signed out. */ }
          setTestAvailable(true);
        } else {
          setTestAvailable(false);
        }
      })
      .catch(() => { if (!controller.signal.aborted) setTestAvailable(false); });
    return () => controller.abort();
  }, []);

  function setTestSession(active) {
    try {
      const storage = testSessionStorage();
      if (active) storage?.setItem(sessionKey, 'active');
      else storage?.removeItem(sessionKey);
    } catch { /* The test session can still run in memory. */ }
    setTestSignedIn(active);
  }

  if (testAvailable === null) return <p role="status" className="py-24 text-center text-muted">Opening merchant portal…</p>;
  if (testAvailable && testSignedIn) return <TestPortal onSignOut={() => setTestSession(false)} />;
  return <StaffPortal onTestSignIn={testAvailable ? () => setTestSession(true) : undefined} />;
}

function TestPortal({ onSignOut }) {
  const [data] = useState(() => createTestMerchantData(testSessionStorage()));
  const [products, setProducts] = useState(() => data.products().data);
  const [notice, setNotice] = useState(null);
  const notify = (msg, type = 'ok') => setNotice({ msg, type });
  const reloadProducts = () => setProducts(data.products().data);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timeout);
  }, [notice]);

  return (
    <div className="min-h-screen bg-ivory font-sans text-ink">
      <header className="border-b border-line bg-ink text-ivory">
        <div className="mx-auto flex max-w-shop flex-wrap items-center justify-between gap-4 px-5 py-5">
          <a href="/" className="font-display text-2xl font-semibold">SIR LIFESTYLE</a>
          <button onClick={onSignOut} className="text-sm">Sign out of test account</button>
        </div>
      </header>
      <p className="bg-sand px-4 py-2.5 text-center text-sm">Test merchant account · Changes stay in this browser tab.</p>
      <Toast notice={notice} onClose={() => setNotice(null)} />
      <InstagramImport products={products} reloadProducts={reloadProducts} notify={notify} merchantData={data} />
      <MerchantPortal profile={testMerchant} products={products} reloadProducts={reloadProducts} notify={notify}
        identity={testMerchant.email} go={(to) => window.location.assign(to)} merchantData={data} testMode />
    </div>
  );
}

function StaffPortal({ onTestSignIn }) {
  const [session,setSession]=useState(null),[profile,setProfile]=useState(null),[checking,setChecking]=useState(true),[error,setError]=useState('');
  const [products,setProducts]=useState([]),[notice,setNotice]=useState(null),[showAuth,setShowAuth]=useState(false),[mode,setMode]=useState('merchant');
  const [phone,setPhone]=useState(''),[otp,setOtp]=useState(''),[otpSent,setOtpSent]=useState(false);
  const [authOptions,setAuthOptions]=useState(null);
  useEffect(()=>{let active=true;loadAuthOptions(publicConfig).then(options=>{if(active)setAuthOptions(options);}).catch(()=>{if(active)setAuthOptions({unavailable:true});});return()=>{active=false;};},[]);
  const notify=useCallback((msg,type='ok')=>setNotice({msg,type}),[]);
  const closeAuth=useCallback(()=>setShowAuth(false),[]);
  const loadProducts=useCallback(async()=>{
    const {data,error}=await merchantData.products();
    if(error)notify(error.message,'error');else setProducts(data);
  },[notify]);
  useEffect(()=>{
    let mounted=true;
    supabase.auth.getSession().then(({data,error})=>{if(!mounted)return;if(error){setError(error.message);setChecking(false);}else{setSession(data.session);if(!data.session)setChecking(false);}}).catch(e=>{if(mounted){setError(e.message);setChecking(false);}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>{if(mounted){setSession(s);if(!s){setProfile(null);setChecking(false);}}});
    return()=>{mounted=false;subscription.unsubscribe();};
  },[]);
  useEffect(()=>{
    if(!session)return;let mounted=true;setChecking(true);setError('');setProfile(null);setShowAuth(false);
    supabase.from('profiles').select('*').eq('id',session.user.id).single().then(({data,error})=>{if(!mounted)return;if(error)setError('Could not verify staff access. Please try again.');else setProfile(data);setChecking(false);}).catch(e=>{if(mounted){setError(e.message);setChecking(false);}});
    return()=>{mounted=false;};
  },[session?.user?.id]);
  useEffect(()=>{if(isStaff(profile?.role))loadProducts();},[profile?.id,profile?.role,loadProducts]);
  useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(null),6000);return()=>clearTimeout(t);},[notice]);
  async function googleLogin(){const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+'/merchant-portal/'}});if(error)notify(error.message,'error');}
  async function emailLogin(email){const {error}=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:signInReturnUrl(window.location)}});if(error){notify(error.message,'error');return false;}return true;}
  async function sendOtp(e){e.preventDefault();const {error}=await supabase.auth.signInWithOtp({phone:toE164(phone)});if(error)notify(error.message,'error');else setOtpSent(true);}
  async function verifyOtp(e){e.preventDefault();const {error}=await supabase.auth.verifyOtp({phone:toE164(phone),token:otp.trim(),type:'sms'});if(error)notify(error.message,'error');else{setOtpSent(false);setOtp('');}}
  async function signOut(){const {error}=await supabase.auth.signOut();if(error)notify(error.message,'error');else{setProfile(null);setProducts([]);}}
  const identity=session?.user?.email||session?.user?.phone||'';
  return <div className="min-h-screen bg-ivory font-sans text-ink">
    <header className="border-b border-line bg-ink text-ivory"><div className="mx-auto flex max-w-shop flex-wrap items-center justify-between gap-4 px-5 py-5"><a href="/" className="font-display text-2xl font-semibold">SIR LIFESTYLE</a><nav className="flex items-center gap-5 text-sm"><a href="/catalogue/">View shop</a>{session&&<><span className="max-w-[180px] truncate">{identity}</span><button onClick={signOut}>Sign out</button></>}</nav></div></header>
    <Toast notice={notice} onClose={()=>setNotice(null)}/>
    {checking ? <p role="status" className="py-24 text-center text-muted">Checking staff access…</p>
      : error ? <div role="alert" className="mx-auto max-w-lg px-5 py-24 text-center">
        <p>{error}</p>
        <button className="btn-dark mt-5" onClick={() => location.reload()}>Try again</button>
        {onTestSignIn && <button className="btn-line mt-5" onClick={onTestSignIn}>Sign in as test merchant</button>}
      </div>
        : isStaff(profile?.role) ? <>
          {profile.role !== 'ta' && <InstagramImport products={products} reloadProducts={loadProducts} notify={notify} merchantData={merchantData} />}
          <MerchantPortal profile={profile} products={products} reloadProducts={loadProducts} notify={notify}
            identity={identity} go={(to) => window.location.assign(to)} merchantData={merchantData} />
        </>
          : <main className="mx-auto max-w-lg px-5 py-24 text-center">
            <p className="eyebrow text-gold-deep">SIR Lifestyle · Staff only</p>
            <h1 className="h-display mt-3 text-4xl">Merchant portal</h1>
            <p className="mt-4 text-muted">
              {session ? 'This account does not have staff access. Ask the owner to add you.' : 'Sign in to manage products, categories, photos and orders.'}
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {!session && <button className="btn-dark" onClick={() => { setMode('merchant'); setShowAuth(true); }}>Staff sign in</button>}
              {onTestSignIn && <button className="btn-line" onClick={onTestSignIn}>Sign in as test merchant</button>}
            </div>
            <a href="/" className="mt-6 block text-sm underline">Back to the shop</a>
          </main>}
    <AuthModal open={showAuth} mode={mode} setMode={setMode} onClose={closeAuth} providers={authOptions} emailLogin={emailLogin} googleLogin={googleLogin} sendOtp={sendOtp} verifyOtp={verifyOtp} phone={phone} setPhone={setPhone} otp={otp} setOtp={setOtp} otpSent={otpSent} setOtpSent={setOtpSent}/>
  </div>;
}
