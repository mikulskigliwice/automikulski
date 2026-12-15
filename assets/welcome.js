(() => {
  'use strict';
  const banner = document.getElementById('offer');
  if (!banner || location.hash || !banner.animate) return;
  const key = 'am-welcome-v1';
  try { if (sessionStorage.getItem(key)) return; } catch {}
  const events = new AbortController();
  const options = {signal: events.signal};
  let timer, clock;
  function dismiss() {
    clearTimeout(timer);
    events.abort();
    clock?.cancel();
    banner.hidden = true;
  }
  function show() {
    if (document.hidden) return;
    if (location.hash || scrollY > 8 || document.activeElement !== document.body ||
        document.querySelector('.menu-button[aria-expanded="true"]')?.offsetWidth || innerHeight < 450) return dismiss();
    banner.hidden = false;
    document.dispatchEvent(new CustomEvent('am:banner-view'));
    try { sessionStorage.setItem(key, '1'); } catch {}
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    clock = banner.querySelector('#clock').animate(
      [{transform:'scaleX(1)'}, {transform: reduced ? 'scaleX(1)' : 'scaleX(0)'}],
      {duration:7000, fill:'forwards'}
    );
    clock.onfinish = dismiss;
  }
  function schedule() {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(show, 1000);
  }
  function update() {
    if (!clock) return schedule();
    if (document.hidden || banner.matches(':focus-within')) clock.pause();
    else clock.play();
  }
  document.addEventListener('visibilitychange', update, options);
  banner.addEventListener('focusin', update, options);
  banner.addEventListener('focusout', () => queueMicrotask(() => { if (!banner.hidden) update(); }), options);
  banner.addEventListener('click', e => {
    if (e.target.closest('button,a')) dismiss();
  }, options);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') dismiss(); }, options);
  document.addEventListener('focusin', e => { if (!banner.contains(e.target) && e.target!==document.body) dismiss(); }, options);
  document.addEventListener('click', e => { if (!banner.contains(e.target)) dismiss(); }, options);
  window.addEventListener('hashchange', dismiss, options);
  window.addEventListener('pagehide', dismiss, options);
  window.addEventListener('scroll', () => { if (scrollY > 8) dismiss(); }, options);
  schedule();
})();
