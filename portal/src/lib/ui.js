import { useEffect } from 'react';

// Frontend-only helpers for overlays (drawer, dialogs). No data logic lives here.

// Stops the page behind an open overlay from scrolling, without a layout jump.
export function useLockBody(active) {
  useEffect(() => {
    if (!active) return;
    const { overflow, paddingRight } = document.body.style;
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
    };
  }, [active]);
}

// Calls fn when Escape is pressed while active.
export function useEscape(active, fn) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e) => { if (e.key === 'Escape') fn(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, fn]);
}

// Scroll reveal for anything marked data-reveal (see index.css): it rises into place once, when it comes into view.
// New elements added later (a new page of products, a filter change) are picked up too.
export function useReveal() {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const root = document.documentElement;
    root.classList.add('reveal-ready');
    const pending = new Set();
    const show = (el) => { el.classList.add('is-in'); io.unobserve(el); pending.delete(el); };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        // in view now, or already scrolled past: show it
        if (e.isIntersecting || e.boundingClientRect.bottom < 0) show(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });

    // safety net for big jumps (End key, a link far down the page): anything that has reached the screen,
    // or is above it, is shown, so nothing is ever left invisible
    let checking = false;
    const sweep = () => {
      checking = false;
      const line = window.innerHeight * 0.94;
      pending.forEach((el) => { if (!el.isConnected) pending.delete(el); else if (el.getBoundingClientRect().top < line) show(el); });
    };
    const onScroll = () => { if (!checking) { checking = true; setTimeout(sweep, 100); } };

    let queued = false;
    const scan = () => {
      queued = false;
      document.querySelectorAll('[data-reveal]:not(.is-in)').forEach((el) => {
        if (!pending.has(el)) { pending.add(el); io.observe(el); }
      });
      onScroll(); // also check right away, for a page that opens part-way down
    };
    // a short timer rather than the next frame, so it still runs in a background tab
    const queue = () => { if (!queued) { queued = true; setTimeout(scan, 30); } };
    scan();
    const mo = new MutationObserver(queue);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      io.disconnect(); mo.disconnect(); window.removeEventListener('scroll', onScroll);
      root.classList.remove('reveal-ready');
    };
  }, []);
}

// a short stagger for items in a row: 0, 60, 120, 180 ms, then again
export const stagger = (i, per = 4) => ({ '--d': `${(i % per) * 0.06}s` });

export const fmtDate = (d) => {
  try {
    return new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  } catch { return ''; }
};
export const fmtDay = (d) => {
  try {
    return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return ''; }
};

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
