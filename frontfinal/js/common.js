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
    available: 'Available', reserved: 'Reserved', on_loan: 'On loan',
    requested: 'Pending', issued: 'Issued', returned: 'Returned', rejected: 'Rejected', cancelled: 'Cancelled',
  };
  const CATEGORY_GLYPH = { Camera: '◉', Laptop: '▭', Audio: '♪', Lighting: '✺', VR: '◎', Projector: '▶', Tripod: '⟁' };

  /* ---------- HTML-шаблоны ---------- */
  // Статус-«штамп»: всегда с текстом, поэтому понятен и без цвета
  const stamp = (status, size = 'md') =>
    `<span class="stamp stamp--${esc(status)} stamp--${size}">${esc(STATUS_LABEL[status] || status)}</span>`;

  // Карточка-«бирка». Ссылка только на названии, но растянута на всю карточку (класс stretched)
  function equipmentCard(item, i = 0) {
    return `
      <article class="tag-card tag-card--${esc(item.status)}" style="--i:${i}">
        <div class="tag-card__top">
          <span class="tag-card__glyph" aria-hidden="true">${CATEGORY_GLYPH[item.category] || '■'}</span>
          <span class="tag-card__asset">${esc(item.assetTag)}</span>
        </div>
        <h3 class="tag-card__title"><a class="stretched" href="equipment.html?id=${encodeURIComponent(item.id)}">${esc(item.name)}</a></h3>
        <p class="tag-card__meta"><span>${esc(item.category)}</span><span aria-hidden="true">·</span><span>${esc(item.location)}</span></p>
        <div class="tag-card__perf" aria-hidden="true"></div>
        <div class="tag-card__bottom">
          <span class="tag-card__cond">Condition: <strong>${esc(item.condition)}</strong></span>
          ${stamp(item.status)}
        </div>
      </article>`;
  }

  const loading = (label = 'Loading…') =>
    `<p class="loading" role="status"><span class="spinner" aria-hidden="true"></span> ${esc(label)}</p>`;

  const skeleton = (count = 6) =>
    `<div class="grid" aria-hidden="true">${'<div class="skeleton"></div>'.repeat(count)}</div>`;

  const emptyState = (title, text = '', action = '') => `
    <div class="empty">
      <div class="empty__art" aria-hidden="true">¯\\_(ツ)_/¯</div>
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
  function requireAuth({ coordinator = false } = {}) {
    const user = API.currentUser();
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
    if (user.role === 'coordinator') $$('[data-coordinator-only]').forEach((el) => { el.hidden = false; });
    $('#logout').addEventListener('click', () => { API.logout(); location.href = 'index.html'; });
  }

  /* ---------- тема ---------- */
  function initTheme() {
    const btn = $('#theme-toggle');
    if (!btn) return;
    const apply = (theme) => {
      document.documentElement.dataset.theme = theme;
      btn.setAttribute('aria-pressed', String(theme === 'dark'));
      btn.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
      btn.querySelector('span').textContent = theme === 'dark' ? '☾' : '☀';
      $('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#14130f' : '#f3eee4');
      try { localStorage.setItem('tagout.theme', theme); } catch { /* ignore */ }
    };
    apply(document.documentElement.dataset.theme || 'light');
    btn.addEventListener('click', () => apply(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  }

  /* ---------- уведомления ---------- */
  // Контейнер #toasts имеет aria-live — скринридер зачитает сообщение сам
  function toast(message, tone = 'ok') {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = `toast toast--${tone}`;
    el.innerHTML = `<span>${esc(message)}</span><button type="button" class="toast__close" aria-label="Dismiss notification">×</button>`;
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
  const setTitle = (title) => { document.title = title ? `${title} · TAGOUT` : 'TAGOUT · Campus Equipment Lending'; };

  document.addEventListener('DOMContentLoaded', initTheme);

  window.UI = {
    $, $$, esc, formatDateTime, timeAgo, STATUS_LABEL, CATEGORY_GLYPH,
    stamp, equipmentCard, loading, skeleton, emptyState, errorState, loanTrack,
    requireAuth, toast, confirmDialog, setFieldError, debounce, param, setTitle,
  };
})();
