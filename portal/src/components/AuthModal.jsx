import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, ArrowLeft, ShieldCheck } from 'lucide-react';
import { STORE_NAME } from '../config';
import { useEscape, useLockBody } from '../lib/ui';
import { Mark, GoogleG } from './Brand';

export default function AuthModal({
  open, mode, setMode, onClose, providers, emailLogin, googleLogin, sendOtp, verifyOtp, phone, setPhone, otp, setOtp, otpSent, setOtpSent,
}) {
  const [sending, setSending] = useState(false);
  const [email,setEmail]=useState(''),[emailSent,setEmailSent]=useState(false);
  const codeRef = useRef(null);
  const close = useCallback(() => onClose(), [onClose]);
  useLockBody(open);
  useEscape(open, close);
  useEffect(() => { if (otpSent) codeRef.current?.focus(); }, [otpSent]);

  if (!open) return null;
  const staffMode = mode === 'merchant';

  // keep the button from being pressed twice while the request runs
  const wrap = (fn) => async (e) => {
    if (sending) { e.preventDefault(); return; }
    setSending(true);
    try { await fn(e); } finally { setSending(false); }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <div className="anim-fade absolute inset-0 bg-ink/65" onClick={close} />
      <div className="anim-sheet relative w-full max-w-[420px] overflow-hidden rounded-t-[28px] bg-ivory shadow-sheet sm:rounded-[28px]">
        <div className="spotlight relative px-6 pb-7 pt-8 text-center text-ivory">
          <button onClick={close} className="icon-btn absolute right-2.5 top-2.5 text-ivory/70 hover:text-ivory" aria-label="Close"><X className="h-5 w-5" /></button>
          <Mark className="mx-auto h-14 w-14" />
          <h2 id="auth-title" className="h-display mt-3 text-[30px]">
            {staffMode ? 'Staff sign in' : `Sign in to ${STORE_NAME}`}
          </h2>
          <p className="mt-1.5 text-sm text-ivory/65">
            {staffMode ? 'Use an account the owner has given staff access to.' : 'Track your orders and keep your details in one place.'}
          </p>
        </div>

        <div className="space-y-5 px-6 pb-safe pt-6 sm:pb-7">
          {!providers && <p role="status" className="text-sm text-muted">Loading sign-in options…</p>}
          {providers?.unavailable && <p role="alert" className="text-sm text-muted">Sign-in is temporarily unavailable. Please try again.</p>}
          {providers?.google && <button onClick={googleLogin} className="btn-line w-full gap-3 border-line py-3 text-[15px]">
            <GoogleG /> Continue with Google
          </button>}

          {providers?.email && (emailSent ? <div role="status" className="space-y-3 text-sm"><p>Check <strong>{email}</strong> for your sign-in link.</p><button type="button" className="link" onClick={()=>setEmailSent(false)}>Use a different email</button></div> : <form className="space-y-3" onSubmit={wrap(async event=>{event.preventDefault();if(await emailLogin(email.trim()))setEmailSent(true);})}><label htmlFor="staff-email" className="label">Email address</label><input id="staff-email" type="email" autoComplete="email" className="field" placeholder="you@example.com" required value={email} onChange={event=>setEmail(event.target.value)}/><button disabled={sending} className="btn-dark w-full">{sending?'Sending…':'Email me a sign-in link'}</button></form>)}

          {providers?.phone && <><div className="flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> or use your phone <span className="h-px flex-1 bg-line" />
          </div>

          {!otpSent ? (
            <form onSubmit={wrap(sendOtp)} className="space-y-3">
              <div>
                <label htmlFor="auth-phone" className="label">Mobile number</label>
                <input id="auth-phone" type="tel" inputMode="tel" autoComplete="tel" required className="field" placeholder="017XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <button disabled={sending} className="btn-dark w-full">{sending ? 'Sending…' : 'Text me a code'}</button>
            </form>
          ) : (
            <form onSubmit={wrap(verifyOtp)} className="space-y-3">
              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="auth-otp" className="label">6-digit code</label>
                  <button type="button" onClick={() => { setOtpSent(false); setOtp(''); }} className="flex items-center gap-1 text-xs font-medium text-muted hover:text-ink">
                    <ArrowLeft className="h-3 w-3" /> Change number
                  </button>
                </div>
                <input id="auth-otp" ref={codeRef} required inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                  className="field text-center font-mono text-xl tracking-[0.5em]" placeholder="······" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
                <p className="hint">Sent by SMS to {phone}.</p>
              </div>
              <button disabled={sending} className="btn-gold w-full">{sending ? 'Checking…' : 'Verify and sign in'}</button>
            </form>
          )}</>}

          <div className="border-t border-line pt-4 text-center text-[13px] text-muted">
            {staffMode ? (
              <button onClick={() => setMode('customer')} className="link">Back to customer sign in</button>
            ) : (
              <button onClick={() => setMode('merchant')} className="inline-flex min-h-[36px] items-center gap-1.5 hover:text-ink">
                <ShieldCheck className="h-4 w-4" /> Staff? Sign in to the merchant portal
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
