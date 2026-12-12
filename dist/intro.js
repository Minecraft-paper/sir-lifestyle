// Play on shop arrivals and refreshes; history and authentication callbacks open directly.
(function () {
  var root = document.documentElement;
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var landing = ['/', '/index.html', '/catalogue', '/catalogue/', '/catalogue/index.html'].includes(location.pathname);
  var callback = /(?:access_token|refresh_token|error_description)=/.test(location.hash) || new URLSearchParams(location.search).has('code');
  var navigation = window.performance?.getEntriesByType?.('navigation')?.[0];
  var reload = navigation ? navigation.type === 'reload' : window.performance?.navigation?.type === 1;
  var returning = navigation ? navigation.type === 'back_forward' : window.performance?.navigation?.type === 2;
  if ((!landing && !reload) || callback || returning) {
    root.classList.add('intro-skip');
    window.__hideIntro = function () {};
    return;
  }

  var start;
  var mounted = false;
  var requested = false;
  var minimum = calm ? 900 : 1600;
  var fadeDuration = calm ? 500 : 1000;
  var closing = false;
  var readyTimer;
  var safetyTimer;
  root.classList.remove('intro-skip');
  root.classList.add('intro-on');

  function dismiss(immediate) {
    if (closing) return;
    // The ready signal can arrive before the intro markup has been parsed.
    if (!immediate && !mounted) { requested = true; return; }
    var remaining = minimum - (Date.now() - start);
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
      setTimeout(function () { el.remove(); }, fadeDuration);
    } else {
      root.classList.add('intro-skip');
    }
    root.classList.remove('intro-on');
  }

  function onKey(event) { if (event.key === 'Escape' || event.key === 'Tab') dismiss(true); }
  function mount() {
    if (closing) return;
    mounted = true;
    start = Date.now();
    if (requested) dismiss(false);
  }
  document.addEventListener('keydown', onKey);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once: true});
  else mount();
  window.__hideIntro = function () { dismiss(false); };
  // The entrance never holds the shop hostage to a slow request or a failed script.
  safetyTimer = setTimeout(function () { dismiss(true); }, 3000);
  window.addEventListener('pageshow', function (event) { if (event.persisted) dismiss(true); });
})();
