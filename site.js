/* 单页四幕导航：
   1) 滚出红海后顶栏换成实底；
   2) 当前所在板块在导航上高亮；
   3) 各幕锚点跳转由 CSS 的 scroll-behavior 平滑滚动完成。 */
(() => {
  'use strict';

  const bar = document.getElementById('sitebar');
  const hero = document.getElementById('sea');
  const links = Array.from(document.querySelectorAll('.chapters a[href^="#"]'));
  const targets = links
    .map((link) => document.getElementById(link.hash.slice(1)))
    .filter(Boolean);
  let tick = false;

  function syncBar() {
    const y = window.scrollY || window.pageYOffset || 0;
    const heroH = hero ? hero.offsetHeight : 0;
    const solid = y > Math.max(72, heroH - 150);
    bar.classList.toggle('is-solid', solid);
  }

  function syncActive() {
    if (!targets.length) return;
    const y = window.scrollY || window.pageYOffset || 0;
    const doc = document.documentElement;
    const atBottom = y + window.innerHeight >= doc.scrollHeight - 4;
    let current = targets[0];
    if (atBottom) {
      current = targets[targets.length - 1];
    } else {
      const probe = y + window.innerHeight * 0.4;
      for (const target of targets) {
        const top = target.getBoundingClientRect().top + y;
        if (top <= probe) current = target;
      }
    }
    /* 桌面并排的 03 计时器 / 04 备忘录：整组同时点亮 */
    const currentTop = current.getBoundingClientRect().top + y;
    const on = new Set();
    for (const target of targets) {
      const top = target.getBoundingClientRect().top + y;
      if (target === current || Math.abs(top - currentTop) <= 80) on.add(target.id);
    }
    for (const link of links) {
      if (on.has(link.hash.slice(1))) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }

  function onScroll() {
    if (tick) return;
    tick = true;
    requestAnimationFrame(() => {
      tick = false;
      syncBar();
      syncActive();
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  window.addEventListener('load', onScroll);
  syncBar();
  syncActive();
})();
