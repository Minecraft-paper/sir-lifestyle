// Loading screen timing. Runs in <head> before the page draws, so the curtain is up from the first frame.
// It shows on the first visit in a browser session only; later page loads skip it. It stays up for at least
// a moment so it never flickers, lifts as soon as the products are in (app.js calls window.__hideIntro),
// and never stays longer than 6 seconds.
(function () {
  var root = document.documentElement;
  var seen = false;
  try { seen = sessionStorage.getItem('sir-lifestyle-intro') === '1'; sessionStorage.setItem('sir-lifestyle-intro', '1'); } catch (e) {}
  if (seen) { root.classList.add('intro-skip'); window.__hideIntro = function () {}; return; }

  var start = Date.now();
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MIN = calm ? 250 : 1100;
  var done = false;
  root.classList.add('intro-on');
  window.__hideIntro = function () {
    if (done) return;
    done = true;
    setTimeout(function () {
      var el = document.getElementById('intro');
      root.classList.remove('intro-on');
      if (!el) return;
      el.classList.add('intro-out');
      setTimeout(function () { el.remove(); }, 1100);
    }, Math.max(0, MIN - (Date.now() - start)));
  };
  setTimeout(window.__hideIntro, 6000);
})();
