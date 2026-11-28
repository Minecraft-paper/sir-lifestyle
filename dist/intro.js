// One brief first-visit entrance. Checkout, account callbacks and repeat visits open directly.
(function () {
  var root = document.documentElement;
  var seen = false;
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var landing = location.pathname === '/' || location.pathname === '/catalogue/';
  var callback = /(?:access_token|refresh_token|error_description)=/.test(location.hash) || new URLSearchParams(location.search).has('code');
  try { seen = sessionStorage.getItem('sir-lifestyle-intro-v2') === '1'; sessionStorage.setItem('sir-lifestyle-intro-v2', '1'); } catch (e) {}
  if (seen || calm || !landing || callback) {
    root.classList.add('intro-skip');
    window.__hideIntro = function () {};
    return;
  }

  var start = Date.now();
  var closing = false;
  var readyTimer;
  var safetyTimer;
  root.classList.add('intro-on');

  function dismiss(immediate) {
    if (closing) return;
    var remaining = 450 - (Date.now() - start);
    if (!immediate && remaining > 0) {
      if (!readyTimer) readyTimer = setTimeout(function () { dismiss(true); }, remaining);
      return;
    }
    closing = true;
    clearTimeout(readyTimer);
    clearTimeout(safetyTimer);
    document.removeEventListener('keydown', onKey);
    var el = document.getElementById('intro');
    if (el) {
      el.classList.add('intro-out');
      el.setAttribute('aria-hidden', 'true');
      el.inert = true;
      setTimeout(function () { el.remove(); }, 360);
    } else {
      root.classList.add('intro-skip');
    }
    root.classList.remove('intro-on');
  }

  function onKey(event) { if (event.key === 'Escape' || event.key === 'Tab') dismiss(true); }
  function bindSkip() {
    var button = document.querySelector('[data-skip-intro]');
    if (button) button.addEventListener('click', function () { dismiss(true); });
  }
  document.addEventListener('keydown', onKey);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindSkip, {once: true});
  else bindSkip();
  window.__hideIntro = function () { dismiss(false); };
  // The entrance never holds the shop hostage to a slow request or a failed script.
  safetyTimer = setTimeout(function () { dismiss(true); }, 1800);
  window.addEventListener('pageshow', function (event) { if (event.persisted) dismiss(true); });
})();
