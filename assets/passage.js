(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const durations = { wake: 740, return: 660 };
  let leaving = false;
  let passage = null;
  let departure = 0;
  let cleanup = 0;

  function ensurePassage() {
    if (passage && passage.isConnected) return passage;
    passage = document.createElement('div');
    passage.className = 'passage';
    passage.setAttribute('aria-hidden', 'true');
    const glow = document.createElement('div');
    glow.className = 'passage-glow';
    passage.append(glow);
    document.body.append(passage);
    void passage.offsetWidth;
    return passage;
  }

  function depart(event) {
    const link = event.target && typeof event.target.closest === 'function'
      ? event.target.closest('a[data-passage]')
      : null;
    if (!link) return;

    if (leaving) {
      event.preventDefault();
      return;
    }
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if ((link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    if (reduceMotion.matches) return;

    /* 单页内的唤醒：暖光盖住红海，同时切到目标板块，再让底下的时钟浮现 */
    const samePage = link.hash && link.pathname === location.pathname && link.search === location.search;
    event.preventDefault();
    leaving = true;
    const direction = link.dataset.passage === 'return' ? 'return' : 'wake';
    root.dataset.passage = direction;
    ensurePassage();
    root.classList.add('is-leaving');

    if (samePage) {
      const target = document.querySelector(link.hash);
      departure = window.setTimeout(() => {
        if (target) {
          target.scrollIntoView({ behavior: 'auto', block: 'start' });
          if (history.replaceState) history.replaceState(null, '', link.hash);
        }
        cleanup = window.setTimeout(() => {
          root.classList.remove('is-leaving');
          leaving = false;
        }, 130);
      }, 520);
      return;
    }

    departure = window.setTimeout(() => window.location.assign(link.href), durations[direction]);
  }

  document.addEventListener('click', depart);

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    window.clearTimeout(departure);
    window.clearTimeout(cleanup);
    leaving = false;
    root.classList.remove('is-leaving');
  });
})();
