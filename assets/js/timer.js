(() => {
  'use strict';

  const root = document.documentElement;
  const pad2 = (n) => String(n).padStart(2, '0');

  /* ── 点阵主视觉：四套主题与点阵数字 ───────────────────────── */

  const THEMES = {
    sandglass: {
      label: '流沙',
      appearance: 'light',
      round: 0.12,
      kicker: '沉下来，一粒一粒落定',
      color: '#ebe3d3',
      sats: [
        { color: '#b8612a', weight: 1.0, activity: 0.85 },
        { color: '#5f7f2a', weight: 0.75, activity: 0.65 },
        { color: '#8e4f86', weight: 0.55, activity: 0.45 },
      ],
    },
    tide: {
      label: '潮汐',
      appearance: 'light',
      round: 0.5,
      kicker: '慢慢涨起来，每一轮都在积蓄',
      color: '#e4eeed',
      sats: [
        { color: '#13807d', weight: 1.0, activity: 0.85 },
        { color: '#3c6fb0', weight: 0.75, activity: 0.65 },
        { color: '#c2703f', weight: 0.55, activity: 0.45 },
      ],
    },
    meridian: {
      label: '星轨',
      appearance: 'dark',
      round: 0.5,
      kicker: '每条轨道各自运转，互不打扰',
      color: '#0a0c19',
      sats: [
        { color: '#aab6ff', weight: 1.1, activity: 0.9 },
        { color: '#f3cf86', weight: 0.85, activity: 0.7 },
        { color: '#7fe0c4', weight: 0.65, activity: 0.55 },
        { color: '#ff9aa8', weight: 0.45, activity: 0.35 },
      ],
    },
    forest: {
      label: '松林',
      appearance: 'light',
      round: 0.22,
      kicker: '风过松梢，日光随着专注升起',
      color: '#edf0e6',
      sats: [],
    },
  };

  const GLYPHS = {
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    ':': ['00', '00', '11', '00', '11', '00', '00'],
  };

  function renderPixelClock(svg, value, round, blinkOff) {
    if (!svg) return;
    const dot = 5;
    const gap = 1.6;
    const step = dot + gap;
    const charGap = step * 1.12;
    let x = 0;
    const parts = [];
    for (const ch of value) {
      const grid = GLYPHS[ch] || GLYPHS['0'];
      const cols = grid[0].length;
      const isColon = ch === ':';
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < cols; c++) {
          const on = grid[r][c] === '1';
          if (!on && isColon) continue;
          const fill = on ? (isColon ? 'var(--accent)' : 'var(--ink)') : 'var(--dot-off)';
          const op = isColon && blinkOff ? '0.32' : '1';
          parts.push(
            `<rect x="${(x + c * step).toFixed(1)}" y="${(r * step).toFixed(1)}" width="${dot}" height="${dot}" rx="${(dot * round).toFixed(2)}" fill="${fill}" opacity="${op}"/>`
          );
        }
      }
      x += cols * step + charGap;
    }
    const w = Math.max(10, x - charGap);
    const h = 7 * step - gap;
    svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);
    svg.setAttribute('width', String(Math.round(w)));
    svg.setAttribute('height', String(Math.round(h)));
    svg.setAttribute('aria-label', value);
    svg.innerHTML = parts.join('');
  }

  /* ── 计时状态机 ───────────────────────────────────────────── */

  const MAX_SECONDS = 180 * 60;
  const clockSvg = document.getElementById('timer-clock');
  const statusEl = document.getElementById('timer-status');
  const kickerEl = document.getElementById('timer-kicker');
  const stageEl = document.getElementById('timer-stage');
  const toggleBtn = document.getElementById('toggle-timer');
  const toggleLabel = document.getElementById('toggle-label');
  const resetBtn = document.getElementById('reset-timer');
  const form = document.getElementById('duration-form');
  const input = document.getElementById('duration-input');
  const applyBtn = document.getElementById('duration-apply');
  const errorEl = document.getElementById('duration-error');

  const state = {
    status: 'running',
    durationMs: 25 * 60 * 1000,
    remainingMs: 25 * 60 * 1000,
    deadline: performance.now() + 25 * 60 * 1000,
    ceilingMs: 25 * 60 * 1000,
    shownSeconds: null,
  };

  let motif = 'sandglass';

  const formatClock = (totalSeconds) => {
    const safe = Math.max(0, totalSeconds);
    return `${pad2(Math.floor(safe / 60))}:${pad2(safe % 60)}`;
  };

  function syncClock(now, force) {
    if (state.status === 'running') {
      // A frame timestamp can predate the click that set the deadline; never count above the starting balance
      state.remainingMs = Math.min(state.ceilingMs, Math.max(0, state.deadline - now));
      if (state.remainingMs <= 0) {
        state.remainingMs = 0;
        state.deadline = null;
        state.status = 'finished';
        updateControls();
        if (engineApi) engineApi.onFinished();
      }
    }
    const seconds = Math.ceil(Math.max(0, state.remainingMs) / 1000);
    if (force || seconds !== state.shownSeconds) {
      state.shownSeconds = seconds;
      const blinkOff = !force && state.status === 'running' && seconds % 2 === 0;
      renderPixelClock(clockSvg, formatClock(seconds), THEMES[motif].round, blinkOff);
    }
  }

  const STATUS_LABEL = {
    running: '计时中',
    paused: '已暂停',
    ready: '待开始',
    finished: '已结束',
  };

  function updateControls() {
    statusEl.textContent = `实时点阵主视觉 · ${STATUS_LABEL[state.status]}`;
    stageEl.dataset.status = state.status;

    const view = {
      running: { icon: 'pause', label: '暂停' },
      paused: { icon: 'play', label: '继续' },
      ready: { icon: 'play', label: '开始' },
      finished: { icon: 'replay', label: '重新开始' },
    }[state.status];

    toggleBtn.querySelectorAll('[data-icon]').forEach((icon) => {
      icon.hidden = icon.dataset.icon !== view.icon;
    });
    toggleLabel.textContent = view.label;
    toggleBtn.setAttribute('aria-label', `${view.label}计时`);
    syncClock(performance.now(), true);
  }

  function pauseTimer() {
    if (state.status !== 'running') return;
    state.remainingMs = Math.min(state.ceilingMs, Math.max(0, state.deadline - performance.now()));
    state.deadline = null;
    state.status = 'paused';
    updateControls();
  }

  function startTimer() {
    if (state.status === 'running') return;
    if (state.status === 'finished' || state.remainingMs <= 0) {
      state.remainingMs = state.durationMs;
    }
    state.ceilingMs = state.remainingMs;
    state.deadline = performance.now() + state.remainingMs;
    state.status = 'running';
    updateControls();
  }

  function resetTimer() {
    state.remainingMs = state.durationMs;
    state.deadline = null;
    state.status = 'ready';
    updateControls();
  }

  toggleBtn.addEventListener('click', () => {
    if (state.status === 'running') pauseTimer();
    else startTimer();
  });
  resetBtn.addEventListener('click', resetTimer);

  /* ── 手动设定时长 ─────────────────────────────────────────── */

  function halfWidth(text) {
    return text
      .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
      .replace(/：/g, ':')
      .replace(/[\u3000\u00a0]/g, ' ')
      .trim();
  }

  function parseDuration(raw) {
    const value = halfWidth(String(raw));
    if (!value) return { ok: false, message: '请输入时长，例如 25:00 或 25' };

    let total = 0;
    if (/^\d+$/.test(value)) {
      const minutes = Number(value);
      if (minutes > 0 && minutes <= 180) total = minutes * 60;
    } else if (/^\d+:\d{1,2}$/.test(value)) {
      const [mm, ss] = value.split(':').map(Number);
      if (ss > 59) return { ok: false, message: '秒数需在 00–59 之间' };
      total = mm * 60 + ss;
    } else {
      return { ok: false, message: '格式如 25:00，也可只填分钟数' };
    }

    if (total <= 0 || total > MAX_SECONDS) {
      return { ok: false, message: '请输入 00:01 至 180:00 之间的时长' };
    }
    return { ok: true, seconds: total };
  }

  function showError(message) {
    form.classList.add('has-error');
    input.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    errorEl.textContent = message;
  }

  function clearError() {
    form.classList.remove('has-error');
    input.classList.remove('is-invalid');
    input.setAttribute('aria-invalid', 'false');
    errorEl.textContent = '';
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const parsed = parseDuration(input.value);
    if (!parsed.ok) {
      showError(parsed.message);
      input.focus();
      return;
    }
    clearError();
    state.durationMs = parsed.seconds * 1000;
    state.remainingMs = state.durationMs;
    state.deadline = null;
    state.status = 'ready';
    input.value = formatClock(parsed.seconds);
    updateControls();
  });

  input.addEventListener('input', () => {
    if (form.classList.contains('has-error')) clearError();
  });

  /* ── 四时点阵引擎 ─────────────────────────────────────────── */

  let engineApi = null;
  const canvas = document.getElementById('hero-canvas');
  const wrap = document.getElementById('canvas-wrap');
  const macroBtn = document.getElementById('macro-toggle');

  if (window.SandglassHero && canvas && wrap) {
    const { createEngine, DotCanvas, HERO_PALETTES } = window.SandglassHero;
    const dc = new DotCanvas(canvas);
    const engines = {
      sandglass: createEngine('sandglass'),
      tide: createEngine('tide'),
      meridian: createEngine('meridian'),
      forest: createEngine('forest'),
    };

    let cssSize = 0;
    let macro = false;
    let visible = true;
    let artTime = 0;
    let lastFrame = 0;
    let lastStamp = null;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const measure = () => {
      const rect = wrap.getBoundingClientRect();
      const remScale = (parseFloat(getComputedStyle(root).fontSize) || 16) / 16;
      cssSize = Math.max(160, Math.min(rect.width || 300, rect.height || 300) / remScale);
      const density = Math.min(3, (window.devicePixelRatio || 1) * remScale);
      dc.resize(cssSize, density);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    };

    measure();
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(wrap);
    else window.addEventListener('resize', measure);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
      }).observe(wrap);
    }

    const flipMacro = () => {
      macro = !macro;
      stageEl.classList.toggle('is-macro', macro);
      macroBtn.textContent = macro ? '拉远看全景' : '放大看细节';
      macroBtn.setAttribute('aria-pressed', String(macro));
      engines[motif].burst();
    };

    wrap.addEventListener('click', flipMacro);
    macroBtn.setAttribute('aria-pressed', 'false');
    macroBtn.addEventListener('click', flipMacro);

    window.addEventListener('keydown', (event) => {
      if (event.target !== wrap) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        flipMacro();
      }
    });

    engineApi = {
      onFinished() {
        engines[motif].burst();
      },
      onThemeChange() {
        engines[motif].burst();
      },
    };

    const render = (now) => {
      requestAnimationFrame(render);
      const reduced = motionQuery.matches;
      const delta = lastStamp === null ? 0 : Math.min(250, Math.max(0, now - lastStamp));
      lastStamp = now;

      syncClock(now, false);
      if (!reduced && state.status !== 'paused') artTime += delta / 1000;

      const interval = reduced ? 1000 : 33;
      if (!visible || cssSize < 8 || now - lastFrame < interval) return;
      lastFrame = now;

      const meta = THEMES[motif];
      let elapsedFraction = 1;
      if (state.status !== 'finished' && state.durationMs > 0) {
        elapsedFraction = Math.min(1, Math.max(0, (state.durationMs - state.remainingMs) / state.durationMs));
      }
      const progress = 0.32 + elapsedFraction * 0.68;

      engines[motif].draw(dc, reduced ? 12.3 : artTime, {
        running: state.status === 'running' && !reduced,
        paused: state.status === 'paused' && !reduced,
        reducedMotion: reduced,
        progress,
        palette: HERO_PALETTES[motif][meta.appearance],
        satellites: meta.sats,
      });
    };

    requestAnimationFrame(render);
  }

  function setMotif(next) {
    if (!THEMES[next]) return;
    motif = next;
    root.dataset.theme = motif;
    document.title = `gzz · ${THEMES[motif].label}计时器`;
    const themeColor = document.getElementById('theme-color');
    if (themeColor) themeColor.setAttribute('content', THEMES[motif].color);
    kickerEl.textContent = THEMES[motif].kicker;
    document.querySelectorAll('[data-set]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.set === motif));
    });
    if (state.shownSeconds !== null) syncClock(performance.now(), true);
    if (engineApi) engineApi.onThemeChange();
  }

  document.querySelectorAll('[data-set]').forEach((button) => {
    button.addEventListener('click', () => setMotif(button.dataset.set));
  });

  updateControls();
})();
