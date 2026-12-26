/* 时钟页脚本：
   1) CHRONOS（chronos.html）按内容自动定高——宽屏是一屏海报（668px），窄下来堆叠时跟着内容长高；
   2) 计时器 510×640 的页面按比例缩进小窗，宽度一变就重算比例；
   3) 两个 iframe 里各自的「返回偶然之鱼」都藏起来——回首页的入口统一放在页面顶部；
   4) 备忘录小窗：下面还有存根时，底部渐隐提示。 */
(() => {
  'use strict';

  /* ── CHRONOS 时钟日历 ── */
  const chronos = document.getElementById('chronosFrame');
  const chronosBox = chronos ? chronos.closest('.chronos-panel') : null;
  if (chronos && chronosBox) {
    const DESIGN_W = 1180; // CHRONOS 双栏整幅海报的设计宽（≥ 它自己的 1061 断点）
    const DESIGN_H = 668;  // 整幅海报高度（内容自然高约 665）
    const STACK_MIN = 700; // 栏宽不足 700 时改用 CHRONOS 自己的堆叠版，并随内容定高
    let lastChronosW = 0;

    const fitChronos = () => {
      const w = chronosBox.clientWidth;
      if (!w || w === lastChronosW) return;
      lastChronosW = w;

      if (w >= STACK_MIN) {
        /* 整幅海报等比缩进栏宽（减去边框，免得最底下一行被裁） */
        const cs = getComputedStyle(chronosBox);
        const borderY = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
        const s = Math.min(1, w / DESIGN_W);
        chronosBox.classList.add('is-scaled');
        chronosBox.style.setProperty('--cs', s.toFixed(4));
        chronosBox.style.setProperty('--ch', (DESIGN_H * s + borderY).toFixed(1) + 'px');
        return;
      }

      /* 手机：CHRONOS 自己的上下堆叠版，按内容长高（迭代收敛，vh 系数很小） */
      chronosBox.classList.remove('is-scaled');
      chronosBox.style.removeProperty('--ch');
      let h = 560;
      chronos.style.height = h + 'px';
      try {
        const doc = chronos.contentDocument;
        if (!doc || !doc.documentElement) return;
        for (let i = 0; i < 8; i++) {
          const need = Math.ceil(doc.documentElement.scrollHeight);
          if (need <= h + 2 || need > 3200) break;
          h = need;
          chronos.style.height = h + 'px';
        }
      } catch (err) {
        /* 尚未就绪或受限时忽略 */
      }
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

    fitChronos();
    if ('ResizeObserver' in window) {
      new ResizeObserver(fitChronos).observe(chronosBox);
    } else {
      window.addEventListener('resize', fitChronos);
    }
    chronos.addEventListener('load', () => {
      if (chronosBox.classList.contains('is-scaled')) tidyChronos();
      else { lastChronosW = 0; fitChronos(); }
      tidyChronos();
    });
    window.addEventListener('load', () => {
      lastChronosW = 0;
      fitChronos();
    });
  }

  /* ── 四时计时器小窗 ── */
  const frame = document.getElementById('timerFrame');
  const box = document.getElementById('timerBox');
  if (frame && box) {
    const DESIGN_W = 510;
    const DESIGN_H = 640;
    let lastW = 0;

    const fit = () => {
      const w = box.clientWidth;
      if (!w || w === lastW) return;
      lastW = w;
      const s = w / DESIGN_W;
      box.style.height = (DESIGN_H * s).toFixed(1) + 'px';
      frame.style.setProperty('--s', s.toFixed(4));
    };

    const tidy = () => {
      try {
        const doc = frame.contentDocument;
        if (!doc || !doc.head || doc.getElementById('gzz-embed-tidy')) return;
        const style = doc.createElement('style');
        style.id = 'gzz-embed-tidy';
        style.textContent = '.page-nav{display:none!important}';
        doc.head.appendChild(style);
      } catch (err) { /* 忽略 */ }
    };

    fit();
    if ('ResizeObserver' in window) {
      new ResizeObserver(fit).observe(box);
    } else {
      window.addEventListener('resize', fit);
    }
    frame.addEventListener('load', tidy);
    tidy();
  }

  /* ── 备忘录小窗：底部渐隐提示还有存根 ── */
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
    if ('MutationObserver' in window) {
      new MutationObserver(syncFade).observe(scroller, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
    }
    syncFade();
    window.setTimeout(syncFade, 400);
  }
})();
