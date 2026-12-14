/*
 * common.js — общие функции для всех страниц:
 * проверка входа и роли, шапка, тема, уведомления, диалог, ошибки полей,
 * форматирование дат и HTML-шаблоны (карточка, штамп статуса, пустое состояние).
 * Всё доступно глобально через объект window.UI.
 */
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Экранирование — данные пользователя никогда не вставляются в HTML «как есть» (защита от XSS)
  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  /* ---------- даты ---------- */
  const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const formatDateTime = (iso) => (iso ? `${dateFmt.format(new Date(iso))}, ${timeFmt.format(new Date(iso))}` : '—');
  function timeAgo(iso) {
    if (!iso) return '';
    const sec = (new Date(iso).getTime() - Date.now()) / 1000;
    const units = [['year', 31557600], ['month', 2629800], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
    for (const [unit, size] of units) if (Math.abs(sec) >= size) return rtf.format(Math.round(sec / size), unit);
    return 'just now';
  }

  const STATUS_LABEL = {
    available: 'Available', reserved: 'Reserved', on_loan: 'On loan', retired: 'Retired',
    requested: 'Pending', issued: 'Issued', returned: 'Returned', rejected: 'Rejected', cancelled: 'Cancelled',
  };
  const CATEGORY_ICON = { Camera: 'camera', Laptop: 'laptop', Audio: 'audio', Lighting: 'lighting', VR: 'vr', Projector: 'projector', Tripod: 'tripod' };
  const CONDITION_LEVEL = { new: 4, good: 3, fair: 2, worn: 1 };

  // SVG-иконка из спрайта, который вставлен в начало каждой страницы
  const icon = (name, cls = 'i') => `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
  const iconFor = (category) => Object.keys(CATEGORY_ICON).find(k => API.categoryMatches(category || '', k)) ? CATEGORY_ICON[Object.keys(CATEGORY_ICON).find(k => API.categoryMatches(category || '', k))] : 'box';

  /* ---------- HTML-шаблоны ---------- */
  // Статус-«штамп»: всегда с текстом, поэтому понятен и без цвета
  const stamp = (status, size = 'md') =>
    `<span class="stamp stamp--${esc(status)} stamp--${size}"><span class="stamp__dot" aria-hidden="true"></span>${esc(STATUS_LABEL[status] || status)}</span>`;

  // Шкала состояния из 4 делений (new = 4, worn = 1)
  const conditionMeter = (condition) => `
    <div class="cond">
      <span>Condition</span>
      <span class="cond__meter" data-level="${CONDITION_LEVEL[condition] || 0}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
      <span class="cond__value">${esc(condition)}</span>
    </div>`;

  // Карточка-«бирка». Ссылка только на названии, но растянута на всю карточку (класс stretched)
  function equipmentCard(item, i = 0) {
    return `
      <article class="tag-card tag-card--${esc(item.status)}" data-cat="${esc(item.category)}" style="--i:${i}">
        <div class="tag-card__media">
          ${item.imageUrl ? `<img class="tag-card__photo" src="${esc(item.imageUrl)}" alt="${esc(item.name)}" loading="lazy" onerror="this.remove()">` : ''}
          <span class="tag-card__asset">${esc(item.assetTag)}</span>
          ${stamp(item.status)}
          ${icon(iconFor(item.category), 'tag-card__icon')}
        </div>
        <div class="tag-card__body">
          <p class="tag-card__cat">${esc(item.category)}</p>
          <h3 class="tag-card__title"><a class="stretched" href="equipment.html?id=${encodeURIComponent(item.id)}">${esc(item.name)}</a></h3>
          <p class="tag-card__meta">${esc(item.description)}</p>
        </div>
      </article>`;
  }

  const loading = (label = 'Loading…') =>
    `<p class="loading" role="status"><span class="spinner" aria-hidden="true"></span> ${esc(label)}</p>`;

  const skeleton = (count = 6) =>
    `<div class="grid" aria-hidden="true">${'<div class="skeleton"></div>'.repeat(count)}</div>`;

  const emptyState = (title, text = '', action = '') => `
    <div class="empty">
      <div class="empty__art" aria-hidden="true">${icon('box')}</div>
      <h2 class="empty__title">${esc(title)}</h2>
      ${text ? `<p class="empty__text">${esc(text)}</p>` : ''}
      ${action}
    </div>`;

  const errorState = (error, retry = true) => `
    <div class="alert alert--error" role="alert">
      <strong>Something went wrong.</strong> ${esc(error?.message)}
      ${retry ? '<button type="button" class="btn btn--ghost btn--sm" data-retry>Try again</button>' : ''}
    </div>`;

  // Путь выдачи: Requested → Issued → Returned (список <ol> с aria-current="step")
  function loanTrack(loan) {
    let steps;
    if (loan.status === 'rejected' || loan.status === 'cancelled') {
      steps = [
        { key: 'requested', label: 'Requested', at: loan.requestedAt, done: true },
        { key: loan.status, label: STATUS_LABEL[loan.status], at: null, done: true, end: true },
      ];
    } else {
      steps = [
        { key: 'requested', label: 'Requested', at: loan.requestedAt, done: true },
        { key: 'issued', label: 'Issued', at: loan.issuedAt, done: !!loan.issuedAt },
        { key: 'returned', label: 'Returned', at: loan.returnedAt, done: !!loan.returnedAt },
      ];
    }
    const current = steps.reduce((acc, s, i) => (s.done ? i : acc), 0);
    return `<ol class="track track--${esc(loan.status)}">${steps.map((s, i) => `
      <li class="track__step${s.done ? ' is-done' : ''}${s.end ? ' is-end' : ''}"${i === current ? ' aria-current="step"' : ''}>
        <span class="track__dot" aria-hidden="true"></span>
        <span class="track__label">${esc(s.label)}</span>
        <span class="track__time">${s.at ? formatDateTime(s.at) : s.done ? '' : 'Not yet'}</span>
      </li>`).join('')}</ol>`;
  }

  /* ---------- вход и роли ---------- */
  // Вызывается в начале каждой закрытой страницы.
  // Не вошёл → на страницу входа; не координатор на странице координатора → в каталог.
  async function requireAuth({ coordinator = false } = {}) {
    let user;
    try { user = await API.restoreSession(); }
    catch (err) {
      document.body.classList.remove('page-hidden');
      document.body.innerHTML = errorState(err, false) + '<p><a href="index.html">Back to sign in</a></p>';
      return null;
    }
    if (!user) {
      const here = location.pathname.split('/').pop() + location.search;
      location.replace(`index.html?next=${encodeURIComponent(here)}`);
      return null;
    }
    if (coordinator && user.role !== 'coordinator') {
      location.replace('catalogue.html');
      return null;
    }
    initLayout(user);
    document.body.classList.remove('page-hidden');
    return user;
  }

  function initLayout(user) {
    $('#user-name').textContent = user.name;
    $('#user-initials').textContent = user.name.split(' ').map((p) => p[0]).join('');
    const role = $('#user-role');
    role.textContent = user.role;
    role.className = `role role--${user.role}`;
    $('.user-chip').title = user.email;
    // Ссылки координатора скрыты в HTML атрибутом hidden и показываются только ему
    if (user.role === 'coordinator') {
      $$('[data-coordinator-only]').forEach((el) => { el.hidden = false; });
      // Значок с числом новых заявок в меню координатора
      API.listLoans({ status: 'requested' }).then((list) => {
        const badge = $('#nav-pending');
        if (badge && list.length) { badge.textContent = list.length; badge.hidden = false; badge.setAttribute('aria-label', `${list.length} pending`); }
      }).catch(() => {});
    }
    $('#logout').addEventListener('click', () => { API.logout(); location.href = 'index.html'; });
    // Сообщение, переданное с предыдущей страницы (например, «Item added»)
    const flash = sessionStorage.getItem('sdu.flash');
    if (flash) { sessionStorage.removeItem('sdu.flash'); setTimeout(() => toast(flash), 300); }
  }

  /* ---------- тема ---------- */
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('sdu.theme', theme); } catch { /* ignore */ }
    $('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#050914' : '#f3f7fe');
    const btn = $('#theme-toggle');
    if (btn) {
      btn.setAttribute('aria-pressed', String(theme === 'dark'));
      btn.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
      btn.querySelector('use').setAttribute('href', theme === 'dark' ? '#i-moon' : '#i-sun');
    }
    $$('[data-theme-choice]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === theme)));
  }
  function initTheme() {
    setTheme(document.documentElement.dataset.theme || 'dark');
    $('#theme-toggle')?.addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  }

  // Подсветка карточки, которая следует за курсором
  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest?.('.tag-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });

  /* ---------- уведомления ---------- */
  // Контейнер #toasts имеет aria-live — скринридер зачитает сообщение сам
  function toast(message, tone = 'ok') {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = `toast toast--${tone}`;
    el.innerHTML = `<span class="toast__icon" aria-hidden="true">${icon(tone === 'error' ? 'info' : 'check')}</span><span>${esc(message)}</span><button type="button" class="toast__close" aria-label="Dismiss notification">×</button>`;
    const remove = () => el.remove();
    el.querySelector('button').addEventListener('click', remove);
    box.appendChild(el);
    setTimeout(remove, 5000);
  }

  /* ---------- диалог подтверждения ---------- */
  // Нативный <dialog>: держит фокус внутри, закрывается по Esc, возвращает фокус.
  // Возвращает Promise: текст заметки (строку) при подтверждении или null при отмене.
  function confirmDialog({ title, description = '', confirmLabel = 'Confirm', tone = 'primary', noteLabel = '', notePlaceholder = '' }) {
    const dialog = $('#action-dialog');
    const form = $('#dialog-form');
    const note = $('#dialog-note');
    const confirmBtn = $('#dialog-confirm');
    $('#dialog-title').textContent = title;
    $('#dialog-text').textContent = description;
    $('#dialog-note-field').hidden = !noteLabel;
    $('#dialog-note-label').textContent = noteLabel;
    note.value = '';
    note.placeholder = notePlaceholder;
    confirmBtn.textContent = confirmLabel;
    confirmBtn.className = `btn btn--${tone}`;

    return new Promise((resolve) => {
      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        form.onsubmit = null; $('#dialog-cancel').onclick = null; dialog.onclose = null; dialog.onclick = null;
        if (dialog.open) dialog.close();
        resolve(value);
      };
      form.onsubmit = (e) => { e.preventDefault(); finish(note.value); };
      $('#dialog-cancel').onclick = () => finish(null);
      dialog.onclose = () => finish(null);
      dialog.onclick = (e) => { if (e.target === dialog) finish(null); };
      dialog.showModal();
    });
  }

  /* ---------- ошибки полей формы ---------- */
  // Связывает текст ошибки с полем через aria-describedby и ставит aria-invalid
  function setFieldError(input, message) {
    const holder = input.closest('.field') || input;
    const errId = `${input.id}-error`;
    let p = document.getElementById(errId);
    const ids = (input.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && x !== errId);
    if (message) {
      if (!p) { p = document.createElement('p'); p.id = errId; p.className = 'field__error'; holder.appendChild(p); }
      p.innerHTML = `<span aria-hidden="true">⚠ </span>${esc(message)}`;
      input.setAttribute('aria-invalid', 'true');
      ids.push(errId);
    } else {
      p?.remove();
      input.removeAttribute('aria-invalid');
    }
    if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
    else input.removeAttribute('aria-describedby');
  }

  /* ---------- мелочи ---------- */
  const debounce = (fn, ms = 300) => {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  };
  const param = (name) => new URLSearchParams(location.search).get(name);
  const setTitle = (title) => { document.title = title ? `${title} · SDU Campus Equipment` : 'SDU Campus Equipment'; };

  document.addEventListener('DOMContentLoaded', initTheme);

  window.UI = {
    $, $$, esc, formatDateTime, timeAgo, STATUS_LABEL, CATEGORY_ICON, CONDITION_LEVEL, icon, iconFor,
    stamp, conditionMeter, equipmentCard, setTheme, loading, skeleton, emptyState, errorState, loanTrack,
    requireAuth, toast, confirmDialog, setFieldError, debounce, param, setTitle,
  };
})();
