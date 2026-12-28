/* 三幕同屏脚本：
   1) 桌面一屏模式：CHRONOS 海报按格子高度等比缩放；计时器直接铺满格子，
      格子较矮时切换紧凑排版；窄屏模式：CHRONOS 按栏宽缩放或切换自带堆叠版，
      计时器随内容自适应高度；
   2) 隐藏 CHRONOS iframe 内自带的返回链接；
   3) 备忘录存根墙：下面还有存根时底部渐隐提示。 */
(() => {
  'use strict';

  const oneScreen = window.matchMedia('(min-width: 960px) and (min-height: 680px) and (orientation: landscape)');

  /* ── CHRONOS 时钟日历 ── */
  const chronos = document.getElementById('chronosFrame');
  const chronosBox = chronos ? chronos.closest('.chronos-panel') : null;
  if (chronos && chronosBox) {
    const DESIGN_W = 1180;
    const DESIGN_H = 668;
    const STACK_MIN = 900;
    let lastW = 0;
    let lastH = 0;
    let lastMode = null;

    const fitChronos = () => {
      const w = chronosBox.clientWidth;
      const h = chronosBox.clientHeight;
      const one = oneScreen.matches;
      if (!w) return;

      if (one) {
        if (w === lastW && h === lastH && lastMode === one) return;
        lastW = w;
        lastH = h;
        lastMode = one;
        chronos.style.removeProperty('height');
        chronosBox.classList.add('is-scaled', 'is-fit');
        chronosBox.style.removeProperty('--ch');
        const s = Math.min(w / DESIGN_W, h / DESIGN_H);
        chronosBox.style.setProperty('--cs', s.toFixed(5));
        return;
      }

      if (w === lastW && h === lastH && lastMode === one) return;
      lastW = w;
      lastH = h;
      lastMode = one;
      chronosBox.classList.remove('is-fit');

      if (w >= STACK_MIN) {
        const cs = getComputedStyle(chronosBox);
        const borderY = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
        const s = Math.min(1, w / DESIGN_W);
        chronosBox.classList.add('is-scaled');
        chronosBox.style.setProperty('--cs', s.toFixed(4));
        chronosBox.style.setProperty('--ch', (DESIGN_H * s + borderY).toFixed(1) + 'px');
        return;
      }

      chronosBox.classList.remove('is-scaled');
      chronosBox.style.removeProperty('--ch');
      let hh = 560;
      chronos.style.height = hh + 'px';
      try {
        const doc = chronos.contentDocument;
        if (!doc || !doc.documentElement) return;
        for (let i = 0; i < 8; i++) {
          const need = Math.ceil(doc.documentElement.scrollHeight);
          if (need <= hh + 2 || need > 3200) break;
          hh = need;
          chronos.style.height = hh + 'px';
        }
      } catch (err) { /* 尚未就绪或受限时忽略 */ }
    };

    const tidyChronos = () => {
      try {
        const doc = chronos.contentDocument;
        if (!doc || !doc.head || doc.getElementById('gzz-embed-tidy')) return;
        const style = doc.createElement('style');
        style.id = 'gzz-embed-tidy';
        style.textContent = '.colophon a[href="../"]{display:none!important}';
        doc.head.appendChild(style);
      } catch (err) { /* 忽略 */ }
    };

    const refitChronos = () => { lastW = 0; lastH = 0; lastMode = null; fitChronos(); };

    fitChronos();
    if ('ResizeObserver' in window) new ResizeObserver(fitChronos).observe(chronosBox);
    else window.addEventListener('resize', fitChronos);
    if (typeof oneScreen.addEventListener === 'function') oneScreen.addEventListener('change', refitChronos);
    else if (typeof oneScreen.addListener === 'function') oneScreen.addListener(refitChronos);
    chronos.addEventListener('load', () => {
      refitChronos();
      tidyChronos();
    });
    window.addEventListener('load', () => {
      refitChronos();
      tidyChronos();
    });
    tidyChronos();
    window.setTimeout(tidyChronos, 260);
    window.setTimeout(tidyChronos, 1100);
  }

  /* ── 四时计时器小窗 ── */
  const frame = document.getElementById('timerFrame');
  const box = document.getElementById('timerBox');
  if (frame && box) {
    const COMPACT_BELOW = 640;
    let lastW = 0;
    let lastH = 0;
    let lastMode = null;

    const setEmbed = (doc, compact) => {
      const root = doc && doc.documentElement;
      if (!root) return;
      if (compact) root.setAttribute('data-embed', 'compact');
      else root.removeAttribute('data-embed');
    };

    const fit = () => {
      const w = box.clientWidth;
      const one = oneScreen.matches;
      if (!w) return;

      if (one) {
        const h = box.clientHeight;
        if (w === lastW && h === lastH && lastMode === one) return;
        lastW = w;
        lastH = h;
        lastMode = one;
        box.style.removeProperty('height');
        try { setEmbed(frame.contentDocument, h < COMPACT_BELOW); } catch (err) { /* 忽略 */ }
        return;
      }

      if (w === lastW && lastMode === one) return;
      lastW = w;
      lastH = 0;
      lastMode = one;
      box.style.removeProperty('height');
      try {
        const doc = frame.contentDocument;
        if (!doc || !doc.documentElement) return;
        setEmbed(doc, false);
        doc.body.style.minHeight = '0';
        let hh = 0;
        for (let i = 0; i < 4; i++) {
          const need = Math.ceil(doc.body.getBoundingClientRect().height);
          if (!need || need === hh || need < 240 || need > 1600) break;
          hh = need;
          box.style.height = hh + 'px';
        }
      } catch (err) { /* 尚未就绪或受限时忽略 */ }
    };

    const refit = () => { lastW = 0; lastH = 0; lastMode = null; fit(); };

    fit();
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(box);
    else window.addEventListener('resize', fit);
    if (typeof oneScreen.addEventListener === 'function') oneScreen.addEventListener('change', refit);
    else if (typeof oneScreen.addListener === 'function') oneScreen.addListener(refit);
    frame.addEventListener('load', refit);
    window.addEventListener('load', refit);
  }

  /* ── 备忘录存根墙：底部渐隐提示 ── */
  const scroller = document.getElementById('plugScroll');
  const plugMemo = scroller ? scroller.closest('.plug-memo') : null;

  const syncFade = () => {
    if (!scroller || !plugMemo) return;
    const more = scroller.scrollHeight - scroller.clientHeight > 6;
    const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 6;
    plugMemo.classList.toggle('is-scrollable', more);
    plugMemo.classList.toggle('at-end', atEnd);
  };

  if (scroller && plugMemo) {
    scroller.addEventListener('scroll', syncFade, { passive: true });
    window.addEventListener('resize', syncFade);
    if (typeof oneScreen.addEventListener === 'function') oneScreen.addEventListener('change', () => window.setTimeout(syncFade, 60));
    if ('ResizeObserver' in window) new ResizeObserver(syncFade).observe(scroller);
    if ('MutationObserver' in window) {
      new MutationObserver(syncFade).observe(scroller, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
    }
    syncFade();
    window.setTimeout(syncFade, 400);
  }
})();
