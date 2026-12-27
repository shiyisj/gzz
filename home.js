(() => {
  'use strict';

  const stage = document.getElementById('stage');
  const flock = murmur(stage.querySelector('.flock'));
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionButton = document.getElementById('motion');
  const fullscreenButton = document.getElementById('fullscreen');
  const notice = document.getElementById('notice');

  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const stillness = [0.5, 0.5];

  let W = 0;
  let H = 0;
  let D = 1;
  let frame = 0;
  let clock = 0;
  let previousTime = 0;
  let playing = !reduceMotion.matches;
  let inView = true;
  let lastMove = -Infinity;
  let wind = 0;
  let pulse = 0;
  let hit = 0;
  let cursor = stillness.slice();
  let impact = [0.5, 0.4];
  let wakeX = 0.5;
  let wakeY = 0.5;
  const trail = [[0.5, 0.5, 1], [0.5, 0.5, 0.98], [0.5, 0.5, 0.94]];

  function measure() {
    W = stage.clientWidth || window.innerWidth;
    H = stage.clientHeight || window.innerHeight;
    const ceiling = Math.min(2, Math.max(1.15, 2400 / W));
    D = clamp(window.devicePixelRatio || 1, 1, ceiling);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function aim(event) {
    cursor = [clamp(event.clientX / W), clamp(event.clientY / H)];
  }

  function steer(event) {
    const now = performance.now();
    const [px, py] = cursor;
    if (now - lastMove > 490 || wind < 0.035) {
      wakeX = px;
      wakeY = py;
      for (const point of trail) {
        point[0] = px;
        point[1] = py;
        point[2] = 1;
      }
    } else {
      const travel = Math.hypot(W * (px - wakeX), H * (py - wakeY));
      const velocity = travel / Math.max(6, now - lastMove);
      trail[0][2] = 0.74 + 0.26 * clamp(velocity / 0.75);
      wakeX = px;
      wakeY = py;
    }
    lastMove = now;
    wind = 0.99;
  }

  function follow(dt) {
    trail[0][0] = wakeX;
    trail[0][1] = wakeY;
    if (!wind) return;
    for (let i = 2; i >= 1; i--) {
      const follow = 1 - Math.exp(-dt / (i === 1 ? 0.084 : 0.128));
      for (let axis = 0; axis < 3; axis++) {
        trail[i][axis] += (trail[i - 1][axis] - trail[i][axis]) * follow;
      }
    }
  }

  function scare(at) {
    impact = at ? at.slice() : cursor.slice();
    if (playing) pulse = 1;
    else wind = 0.83;
    schedule();
  }

  function render() {
    flock(W, H, D, clock, 0, hit, cursor[0], cursor[1], wind, impact[0], impact[1], trail);
  }

  function tick(now) {
    frame = 0;
    if (document.hidden || !inView) {
      previousTime = 0;
      return;
    }

    const dt = previousTime ? Math.min((now - previousTime) * 0.001, 0.1) : 0;
    previousTime = now;
    if (playing) clock += dt;

    if (pulse > 0) {
      pulse = Math.max(0, pulse - dt * 0.45);
      hit = Math.pow(Math.sin(Math.PI * Math.pow(1 - pulse, 0.62)), 2) * 0.76;
    } else {
      hit = 0;
    }

    if (now - lastMove > 45) wind *= Math.exp(-dt * 3.25);
    if (wind < 0.009) wind = 0;
    follow(dt);
    render();

    if (playing || wind > 0 || pulse > 0 || hit > 0) schedule();
  }

  function setPlaying(next, announce = false) {
    playing = next;
    root.classList.toggle('is-paused', !playing);
    motionButton.setAttribute('aria-label', playing ? '暂停动态' : '继续动态');
    motionButton.title = playing ? '暂停动态' : '继续动态';
    if (!playing) {
      previousTime = 0;
      wind = 0;
      pulse = 0;
      hit = 0;
      frame && cancelAnimationFrame(frame);
      frame = 0;
      render();
    } else {
      previousTime = 0;
      schedule();
    }
    if (announce) notice.textContent = playing ? '动态已继续' : '动态已暂停';
  }

  motionButton.addEventListener('click', () => setPlaying(!playing, true));

  if (typeof root.requestFullscreen === 'function') {
    fullscreenButton.addEventListener('click', () => {
      const request = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen();
      if (request && typeof request.catch === 'function') request.catch(() => {});
    });
    document.addEventListener('fullscreenchange', () => {
      const active = Boolean(document.fullscreenElement);
      fullscreenButton.setAttribute('aria-label', active ? '退出全屏' : '进入全屏');
      fullscreenButton.title = active ? '退出全屏' : '进入全屏';
    });
  } else {
    fullscreenButton.hidden = true;
  }

  const isControl = target => Boolean(target.closest('button, a'));

  stage.addEventListener('pointermove', event => {
    if (!event.isPrimary || isControl(event.target)) return;
    aim(event);
    if (playing && event.clientY < H * 0.81) {
      steer(event);
      schedule();
    }
  });

  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || isControl(event.target)) return;
    aim(event);
    scare();
  });

  const release = event => {
    if (event.pointerType === 'mouse') return;
    lastMove = -Infinity;
    wind = 0;
    previousTime = 0;
    schedule();
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  stage.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    wind = 0;
    lastMove = -Infinity;
    previousTime = 0;
    schedule();
  });

  document.addEventListener('visibilitychange', () => {
    previousTime = 0;
    if (document.hidden) {
      wind = 0;
      pulse = 0;
      hit = 0;
    } else {
      schedule();
    }
  });

  const relayout = () => {
    measure();
    schedule();
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(relayout).observe(stage);
  else window.addEventListener('resize', relayout);

  /* 单页里红海滚出视野后停掉渲染，回来再继续 */
  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver((entries) => {
      const next = entries.some((entry) => entry.isIntersecting);
      if (next === inView) return;
      inView = next;
      previousTime = 0;
      frame && cancelAnimationFrame(frame);
      frame = 0;
      if (inView) schedule();
    }, { threshold: 0.02 }).observe(stage);
  }

  const followPreference = event => setPlaying(!event.matches);
  if (typeof reduceMotion.addEventListener === 'function') reduceMotion.addEventListener('change', followPreference);
  else if (typeof reduceMotion.addListener === 'function') reduceMotion.addListener(followPreference);

  root.classList.toggle('is-paused', !playing);
  motionButton.setAttribute('aria-label', playing ? '暂停动态' : '继续动态');
  motionButton.title = playing ? '暂停动态' : '继续动态';
  measure();
  render();
  schedule();
})();
