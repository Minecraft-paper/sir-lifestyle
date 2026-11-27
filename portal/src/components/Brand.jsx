import React from 'react';
import { STORE_NAME } from '../config';

// The crown roundel cropped from the shop's own logo, cut out so it sits on any dark ground.
export function Mark({ className = 'h-10 w-10' }) {
  return (
    <picture>
      <source srcSet="/brand/sir-mark.webp" type="image/webp" />
      <img src="/brand/sir-mark.png" alt="" width="40" height="39" className={`${className} object-contain`} decoding="async" />
    </picture>
  );
}

// Mark + the shop name set in the logo's spaced capitals
export function Logo({ onClick, compact = false, tagline = true }) {
  return (
    <a href="/" onClick={onClick} className="group flex min-w-0 items-center gap-2 sm:gap-3 rounded-lg" aria-label={`${STORE_NAME} home`}>
      <Mark className="h-9 w-9 shrink-0 min-[380px]:h-10 min-[380px]:w-10 sm:h-11 sm:w-11 transition-transform duration-300 group-hover:scale-[1.04]" />
      <span className={`${compact ? 'hidden sm:block' : 'block'} min-w-0 leading-none`}>
        <span className="block whitespace-nowrap font-display text-[clamp(14px,4.7vw,19px)] sm:text-[21px] font-semibold uppercase tracking-[0.13em] min-[380px]:tracking-[0.16em] text-gold-light">{STORE_NAME}</span>
        {tagline && <span className="mt-1 hidden whitespace-nowrap sm:block text-[9.5px] uppercase tracking-[0.3em] text-ivory/50">Luxury · Technology · Prestige</span>}
      </span>
    </a>
  );
}

// Google's own "G" in its own colours, for the sign-in button
export function GoogleG({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#FF3D00" d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  );
}
