(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const durations = { wake: 740, return: 660 };
  let leaving = false;
  let passage = null;
  let departure = 0;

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

    event.preventDefault();
    leaving = true;
    const direction = link.dataset.passage === 'return' ? 'return' : 'wake';
    root.dataset.passage = direction;
    ensurePassage();
    root.classList.add('is-leaving');
    departure = window.setTimeout(() => window.location.assign(link.href), durations[direction]);
  }

  document.addEventListener('click', depart);

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    window.clearTimeout(departure);
    leaving = false;
    root.classList.remove('is-leaving');
  });
})();
