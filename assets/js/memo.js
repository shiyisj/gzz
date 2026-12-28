/* 备忘录 · 偶然印刷所 — 纯原生 JS，数据只存在本机 localStorage */
(() => {
  'use strict';

  const KEY = 'gzz.mondo.memo.v1';
  const MAX = 280;
  const INK_NAMES = { red: '朱红', teal: '松青', gold: '姜黄', ink: '墨黑' };
  const FILTERS = ['all', 'pinned', 'todo', 'done'];

  const pad = (n, w = 3) => String(n).padStart(w, '0');
  const ymd = d => `${d.getFullYear()}.${pad(d.getMonth() + 1, 2)}.${pad(d.getDate(), 2)}`;
  const hm = d => `${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}`;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const el = {
    input: $('#memoInput'),
    sheet: $('.composer-sheet'),
    pinNew: $('#pinNew'),
    charCount: $('#charCount'),
    countWrap: $('#countWrap'),
    inkName: $('#inkName'),
    printBtn: $('#printBtn'),
    composerTip: $('#composerTip'),
    notes: $('#notes'),
    empty: $('#empty'),
    emptyKicker: $('#emptyKicker'),
    emptyTitle: $('#emptyTitle'),
    emptyHint: $('#emptyHint'),
    tabs: $('#wallTabs'),
    search: $('#searchInput'),
    exportBtn: $('#exportBtn'),
    toast: $('#toast'),
    nextNo: $('#nextNo'),
    totalCount: $('#totalCount'),
    tpl: $('#noteTpl'),
  };

  let notes = [];
  let seq = 0;
  let filter = 'all';
  let query = '';
  let editing = null;

  /* ── 存取 ─────────────────────────────────── */

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || data.v !== 1 || !Array.isArray(data.notes)) return false;
      notes = data.notes
        .filter(n => n && typeof n.id === 'string' && typeof n.text === 'string' && typeof n.no === 'number')
        .map(n => ({
          id: n.id,
          no: n.no,
          text: n.text.slice(0, MAX),
          ink: INK_NAMES[n.ink] ? n.ink : 'ink',
          pinned: !!n.pinned,
          done: !!n.done,
          createdAt: Number(n.createdAt) || Date.now(),
          updatedAt: Number(n.updatedAt) || Number(n.createdAt) || Date.now(),
        }));
      seq = Math.max(Number(data.seq) || 0, ...notes.map(n => n.no), 0);
      return true;
    } catch (err) {
      return false;
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, seq, notes }));
    } catch (err) {
      /* 隐身模式或配额满：本次会话仍可用，只是不留存 */
    }
  }

  function seed() {
    const now = Date.now();
    const MIN = 60000;
    const HR = 3600000;
    seq = 3;
    notes = [
      {
        id: uid(), no: 1, ink: 'red', pinned: true, done: false,
        text: '欢迎来到备忘录——每写一张，都会被编号、上色，贴到这面墙上。\n写错了就撕下来重贴，这里不用打草稿。',
        createdAt: now - 2 * HR, updatedAt: now - 2 * HR,
      },
      {
        id: uid(), no: 2, ink: 'gold', pinned: false, done: false,
        text: '周末去趟书店，把《Mondo 电影海报艺术典藏》翻一翻。',
        createdAt: now - 46 * MIN, updatedAt: now - 46 * MIN,
      },
      {
        id: uid(), no: 3, ink: 'teal', pinned: false, done: true,
        text: '给窗台的绿萝浇水。',
        createdAt: now - 26 * HR, updatedAt: now - 25 * HR,
      },
    ];
    persist();
  }

  /* ── 查询与排序 ───────────────────────────── */

  function findNote(id) {
    return notes.find(n => n.id === id) || null;
  }

  function cardOf(id) {
    return el.notes.querySelector('.note[data-id="' + id + '"]');
  }

  function sortNotes(list) {
    return list.sort((a, b) =>
      (Number(b.pinned) - Number(a.pinned)) ||
      (b.createdAt - a.createdAt) ||
      (b.no - a.no));
  }

  function matches(n) {
    if (filter === 'pinned' && !n.pinned) return false;
    if (filter === 'todo' && n.done) return false;
    if (filter === 'done' && !n.done) return false;
    if (query) {
      const hay = (n.text + ' ' + pad(n.no) + ' ' + INK_NAMES[n.ink]).toLowerCase();
      if (!hay.includes(query.toLowerCase())) return false;
    }
    return true;
  }

  function counts() {
    const c = { all: notes.length, pinned: 0, todo: 0, done: 0 };
    for (const n of notes) {
      if (n.pinned) c.pinned += 1;
      if (n.done) c.done += 1; else c.todo += 1;
    }
    return c;
  }

  function emptyCopy() {
    if (query) {
      return {
        kicker: 'NO MATCH',
        title: '翻遍存根，没找到「' + query + '」',
        hint: '换个词试试，或者把搜索框清空。',
      };
    }
    if (filter === 'pinned') return { kicker: 'EMPTY SLOT', title: '「置顶」这栏还空着', hint: '点卡片右下角的图钉，把要紧的那张钉到最上面。' };
    if (filter === 'todo') return { kicker: 'EMPTY SLOT', title: '「待办」一栏空了', hint: '要么还没写，要么全都办完了——都挺好。' };
    if (filter === 'done') return { kicker: 'EMPTY SLOT', title: '还没有核销过一张', hint: '办完一件事，就点卡片上的对勾，盖个章。' };
    return { kicker: 'BLANK WALL', title: '这面墙还空着', hint: '在上面写下第一句，按「开印」——它会拿到编号 001。' };
  }

  /* ── 渲染 ─────────────────────────────────── */

  function tiltOf(n) {
    const x = Math.abs(Math.sin(n.no * 12.9898 + 4.1414) * 43758.5453) % 1;
    return (x * 1.3 - 0.65).toFixed(2) + 'deg';
  }

  function buildCard(n) {
    const node = el.tpl.content.firstElementChild.cloneNode(true);
    node.dataset.id = n.id;
    node.classList.add('ink-' + n.ink);
    node.style.setProperty('--tilt', tiltOf(n));
    if (n.pinned) node.classList.add('is-pinned');
    if (n.done) node.classList.add('is-done');

    $('.note-no', node).textContent = 'NO. ' + pad(n.no);
    const made = new Date(n.createdAt);
    const edit = new Date(n.updatedAt);
    $('.note-date', node).textContent = ymd(made);

    const textEl = $('.note-text', node);
    const meta = $('.note-meta', node);
    const actsView = $('.note-acts[data-mode="view"]', node);
    const actsEdit = $('.note-acts[data-mode="edit"]', node);
    const pinBtn = $('[data-act="pin"]', node);
    const doneBtn = $('[data-act="done"]', node);

    pinBtn.setAttribute('aria-pressed', String(!!n.pinned));
    doneBtn.setAttribute('aria-pressed', String(!!n.done));
    pinBtn.title = n.pinned ? '取消置顶' : '置顶';
    doneBtn.title = n.done ? '取消核销' : '核销';

    if (editing === n.id) {
      node.classList.add('is-editing');
      const ta = document.createElement('textarea');
      ta.className = 'edit-area';
      ta.value = n.text;
      ta.maxLength = MAX;
      ta.rows = Math.min(10, Math.max(3, Math.ceil(n.text.length / 15)));
      ta.spellcheck = false;
      ta.setAttribute('aria-label', '改写这条备忘录');
      textEl.replaceWith(ta);
      actsView.hidden = true;
      actsEdit.hidden = false;
      meta.textContent = '改写中 · ' + n.text.length + ' / ' + MAX;
    } else {
      textEl.textContent = n.text;
      const bits = [hm(made)];
      if (edit - made > 60000) {
        let stamp;
        if (ymd(edit) === ymd(made)) stamp = hm(edit);
        else if (edit.getFullYear() === made.getFullYear()) stamp = pad(edit.getMonth() + 1, 2) + '.' + pad(edit.getDate(), 2) + ' ' + hm(edit);
        else stamp = ymd(edit) + ' ' + hm(edit);
        bits.push('改 ' + stamp);
      }
      bits.push(n.text.length + ' 字');
      meta.textContent = bits.join(' · ');
    }
    return node;
  }

  function updateStats() {
    const c = counts();
    $$('.tab', el.tabs).forEach(tab => {
      const key = tab.dataset.filter;
      tab.setAttribute('aria-selected', String(key === filter));
      const badge = $('.tab-n', tab);
      if (badge) badge.textContent = c[key];
    });
    if (el.totalCount) el.totalCount.textContent = pad(notes.length);
    if (el.nextNo) el.nextNo.textContent = pad(seq + 1);
  }

  function renderEmpty(isEmpty) {
    el.empty.hidden = !isEmpty;
    if (!isEmpty) return;
    const copy = emptyCopy();
    el.emptyKicker.textContent = copy.kicker;
    el.emptyTitle.textContent = copy.title;
    el.emptyHint.textContent = copy.hint;
  }

  function columnCount() {
    const w = el.notes.clientWidth || window.innerWidth;
    if (w >= 840) return 3;
    if (w >= 540) return 2;
    return 1;
  }

  function render() {
    const list = sortNotes(notes.filter(matches));
    const cols = [];
    if (list.length) {
      const frag = document.createDocumentFragment();
      const count = columnCount();
      for (let i = 0; i < count; i++) {
        const col = document.createElement('div');
        col.className = 'notes-col';
        cols.push(col);
        frag.appendChild(col);
      }
      el.notes.replaceChildren(frag);
      // 贴海报：每张依次落到当前最矮的那一列
      for (const n of list) {
        let target = cols[0];
        for (let i = 1; i < cols.length; i++) {
          if (cols[i].offsetHeight < target.offsetHeight - 1) target = cols[i];
        }
        target.appendChild(buildCard(n));
      }
    } else {
      el.notes.replaceChildren();
    }
    updateStats();
    renderEmpty(list.length === 0);

    if (editing) {
      const ta = el.notes.querySelector('.is-editing .edit-area');
      if (ta) {
        ta.focus({ preventScroll: true });
        const len = ta.value.length;
        ta.setSelectionRange(len, len);
      }
    }
  }

  /* ── 提示条 ───────────────────────────────── */

  let toastTimer = 0;

  function hideToast() {
    window.clearTimeout(toastTimer);
    el.toast.classList.remove('is-on');
  }

  function showToast(msg, action, ms = 4200) {
    window.clearTimeout(toastTimer);
    el.toast.replaceChildren();
    const text = document.createElement('span');
    text.textContent = msg;
    el.toast.append(text);
    if (action && typeof action.fn === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-act';
      btn.textContent = action.label;
      btn.addEventListener('click', () => { hideToast(); action.fn(); }, { once: true });
      el.toast.append(btn);
    }
    el.toast.classList.add('is-on');
    toastTimer = window.setTimeout(hideToast, ms);
  }

  /* ── 卡片操作 ─────────────────────────────── */

  function flashCard(card) {
    if (!card) return;
    card.classList.remove('is-flash');
    void card.offsetWidth;
    card.classList.add('is-flash');
    window.setTimeout(() => card.classList.remove('is-flash'), 620);
  }

  function togglePin(id) {
    const n = findNote(id);
    if (!n) return;
    n.pinned = !n.pinned;
    n.updatedAt = Date.now();
    persist();
    render();
    const card = cardOf(id);
    flashCard(card);
    if (card) {
      const r = card.getBoundingClientRect();
      if (r.top < 8) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function toggleDone(id) {
    const n = findNote(id);
    if (!n) return;
    n.done = !n.done;
    n.updatedAt = Date.now();
    persist();

    const card = cardOf(id);
    if (card) {
      card.classList.toggle('is-done', n.done);
      const btn = $('[data-act="done"]', card);
      if (btn) {
        btn.setAttribute('aria-pressed', String(n.done));
        btn.title = n.done ? '取消核销' : '核销';
      }
      if (n.done) {
        card.classList.remove('just-stamped');
        void card.offsetWidth;
        card.classList.add('just-stamped');
        window.setTimeout(() => card.classList.remove('just-stamped'), 520);
      }
    }
    updateStats();

    // 在「待办 / 已办」栏里，盖完章让它停一拍再退场
    const leaves = (filter === 'todo' && n.done) || (filter === 'done' && !n.done);
    if (leaves) window.setTimeout(() => render(), 480);
  }

  function startEdit(id) {
    if (!findNote(id)) return;
    editing = id;
    render();
  }

  function commitEdit(id) {
    const n = findNote(id);
    const card = cardOf(id);
    if (!n || !card) return;
    const ta = $('.edit-area', card);
    const val = (ta ? ta.value : '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
    if (!val) {
      showToast('空的存不了——写点什么，或者按「弃」', null, 2400);
      if (ta) ta.focus();
      return;
    }
    const next = val.slice(0, MAX);
    const changed = next !== n.text;
    n.text = next;
    n.updatedAt = Date.now();
    editing = null;
    persist();
    render();
    if (changed) {
      flashCard(cardOf(id));
      showToast('已改版 · NO. ' + pad(n.no), null, 1800);
    }
  }

  function deleteNote(id, cardArg) {
    const n = findNote(id);
    const card = cardArg || cardOf(id);
    if (!n || !card || card.classList.contains('is-torn')) return;
    if (editing === id) editing = null;
    card.classList.add('is-torn');

    window.setTimeout(() => {
      const idx = notes.findIndex(x => x.id === id);
      if (idx < 0) return;
      const removed = notes.splice(idx, 1)[0];
      persist();
      render();

      showToast('已撕下 NO. ' + pad(removed.no), {
        label: '贴回去',
        fn: () => {
          if (findNote(removed.id)) return;
          notes.splice(Math.min(idx, notes.length), 0, removed);
          persist();
          render();
          const back = cardOf(removed.id);
          if (back) {
            back.classList.add('is-restored');
            window.setTimeout(() => back.classList.remove('is-restored'), 720);
            const r = back.getBoundingClientRect();
            if (r.top < 0 || r.bottom > window.innerHeight) {
              back.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
          showToast('NO. ' + pad(removed.no) + ' 贴回去了', null, 1800);
        },
      });
    }, 300);
  }

  /* ── 开印 ─────────────────────────────────── */

  function currentInk() {
    const r = document.querySelector('input[name="ink"]:checked');
    return r && INK_NAMES[r.value] ? r.value : 'red';
  }

  function updateInkName() {
    el.inkName.textContent = INK_NAMES[currentInk()] || '';
  }

  function updateComposer() {
    const len = el.input.value.length;
    el.charCount.textContent = len;
    el.countWrap.classList.toggle('is-warn', len >= 240 && len < MAX);
    el.countWrap.classList.toggle('is-full', len >= MAX);
  }

  function nudgeSheet() {
    el.sheet.classList.remove('is-shake');
    void el.sheet.offsetWidth;
    el.sheet.classList.add('is-shake');
    window.setTimeout(() => el.sheet.classList.remove('is-shake'), 460);
  }

  function printMemo() {
    const text = el.input.value.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
    if (!text) {
      nudgeSheet();
      el.input.focus();
      showToast('空白印不出来——先写点什么', null, 2000);
      return;
    }

    const now = Date.now();
    seq += 1;
    const n = {
      id: uid(),
      no: seq,
      text: text.slice(0, MAX),
      ink: currentInk(),
      pinned: el.pinNew.checked,
      done: false,
      createdAt: now,
      updatedAt: now,
    };
    notes.push(n);
    persist();

    el.input.value = '';
    el.pinNew.checked = false;
    updateComposer();

    filter = 'all';
    query = '';
    el.search.value = '';
    editing = null;
    render();

    const card = cardOf(n.id);
    if (card) {
      card.classList.add('is-new');
      window.setTimeout(() => card.classList.remove('is-new'), 780);
      const r = card.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    showToast('NO. ' + pad(n.no) + ' 已开印 · 贴到墙上了', null, 2200);
  }

  /* ── 导出存根 ─────────────────────────────── */

  function exportTxt() {
    if (!notes.length) {
      showToast('墙上还没有存根可导出', null, 2000);
      return;
    }
    const now = new Date();
    const list = sortNotes(notes.slice());
    const lines = [];
    lines.push('GZZ PRESS · 备忘录存根');
    lines.push('导出 ' + ymd(now) + ' ' + hm(now) + ' · 共 ' + notes.length + ' 张 · 已核销 ' + notes.filter(n => n.done).length + ' 张');
    lines.push('');
    for (const n of list) {
      const d = new Date(n.createdAt);
      const tags = ['NO. ' + pad(n.no), ymd(d) + ' ' + hm(d), INK_NAMES[n.ink]];
      if (n.pinned) tags.push('置顶');
      tags.push(n.done ? '已核销' : '待办');
      lines.push('----------------------------------------');
      lines.push(tags.join(' ｜ '));
      lines.push('----------------------------------------');
      lines.push(n.text);
      lines.push('');
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '备忘录存根-' + ymd(now).replace(/\./g, '') + '.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('已导出 ' + notes.length + ' 张存根', null, 2000);
  }

  /* ── 事件 ─────────────────────────────────── */

  el.notes.addEventListener('click', e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const card = btn.closest('.note');
    if (!card) return;
    const id = card.dataset.id;
    switch (btn.dataset.act) {
      case 'pin': togglePin(id); break;
      case 'done': toggleDone(id); break;
      case 'edit': startEdit(id); break;
      case 'del': deleteNote(id, card); break;
      case 'save-edit': commitEdit(id); break;
      case 'cancel-edit': editing = null; render(); break;
      default: break;
    }
  });

  el.notes.addEventListener('dblclick', e => {
    if (e.target.closest('button') || e.target.closest('.edit-area')) return;
    const card = e.target.closest('.note');
    if (card && editing !== card.dataset.id) startEdit(card.dataset.id);
  });

  el.notes.addEventListener('keydown', e => {
    const ta = e.target.closest ? e.target.closest('.edit-area') : null;
    if (!ta) return;
    const card = ta.closest('.note');
    const id = card ? card.dataset.id : '';
    if (e.key === 'Escape') {
      e.preventDefault();
      editing = null;
      render();
      const back = cardOf(id);
      const editBtn = back ? $('[data-act="edit"]', back) : null;
      if (editBtn) editBtn.focus();
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      commitEdit(id);
    }
  });

  el.notes.addEventListener('input', e => {
    const ta = e.target.closest ? e.target.closest('.edit-area') : null;
    if (!ta) return;
    const card = ta.closest('.note');
    const meta = card ? $('.note-meta', card) : null;
    if (meta) meta.textContent = '改写中 · ' + ta.value.length + ' / ' + MAX;
  });

  el.tabs.addEventListener('click', e => {
    const tab = e.target.closest('.tab');
    if (!tab) return;
    const next = tab.dataset.filter;
    if (!FILTERS.includes(next) || next === filter) return;
    filter = next;
    render();
  });

  el.search.addEventListener('input', () => {
    query = el.search.value.trim();
    render();
  });

  el.input.addEventListener('input', updateComposer);
  el.input.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      printMemo();
    }
  });
  el.printBtn.addEventListener('click', printMemo);
  el.exportBtn.addEventListener('click', exportTxt);
  $$('input[name="ink"]').forEach(r => r.addEventListener('change', updateInkName));

  window.addEventListener('storage', e => {
    if (e.key !== KEY || editing) return;
    if (load()) render();
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (editing) return;
      if (el.notes.querySelectorAll('.notes-col').length !== columnCount()) render();
    }, 140);
  });

  /* ── 启动 ─────────────────────────────────── */

  function init() {
    const ua = navigator.userAgent || '';
    const isMac = /Mac|iPhone|iPad|iPod/.test(ua);
    const touchy = window.matchMedia && window.matchMedia('(hover: none)').matches;
    if (touchy) el.composerTip.textContent = '写好了就按「开印」';
    else if (isMac) el.composerTip.textContent = '⌘ + Enter 开印';

    if (!load()) seed();
    updateInkName();
    updateComposer();
    render();
  }

  init();
})();
