/* 案头插件：
   1) 把 510×640 的计时器页面等比缩放进插件小窗；
   2) 把 iframe 里计时器自带的「返回偶然之鱼」藏起来——回首页的入口统一放在页面顶部。 */
(() => {
  const frame = document.getElementById('timerFrame');
  const box = document.getElementById('timerBox');
  if (!frame || !box) return;

  const DESIGN_W = 510;
  const DESIGN_H = 640;
  let lastW = 0;

  function fit() {
    const w = box.clientWidth;
    if (!w || w === lastW) return;
    lastW = w;
    const s = w / DESIGN_W;
    box.style.height = (DESIGN_H * s).toFixed(1) + 'px';
    frame.style.setProperty('--s', s.toFixed(4));
  }

  function tidy() {
    try {
      const doc = frame.contentDocument;
      if (!doc || !doc.head || doc.getElementById('gzz-embed-tidy')) return;
      const style = doc.createElement('style');
      style.id = 'gzz-embed-tidy';
      style.textContent = '.page-nav{display:none!important}';
      doc.head.appendChild(style);
    } catch (err) {
      /* 尚未就绪或受限时忽略 */
    }
  }

  fit();
  if ('ResizeObserver' in window) {
    new ResizeObserver(fit).observe(box);
  } else {
    window.addEventListener('resize', fit);
  }
  frame.addEventListener('load', tidy);
  tidy();

  /* 备忘录小窗：下面还有存根时，底部渐隐提示可以继续滚 */
  const scroller = document.getElementById('plugScroll');
  const plugMemo = scroller ? scroller.closest('.plug-memo') : null;

  function syncFade() {
    if (!scroller || !plugMemo) return;
    const more = scroller.scrollHeight - scroller.clientHeight > 6;
    const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 6;
    plugMemo.classList.toggle('is-scrollable', more);
    plugMemo.classList.toggle('at-end', atEnd);
  }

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
