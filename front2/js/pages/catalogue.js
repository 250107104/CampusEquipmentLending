/* Каталог: поиск, категории, фильтр статуса, статистика и кольцо доступности */
(async function () {
  if (!await UI.requireAuth()) return;
  const { $, $$, equipmentCard, skeleton, emptyState, errorState, debounce } = UI;

  // Фильтры хранятся в адресе (?q=&category=&status=) — ссылкой можно поделиться
  const params = new URLSearchParams(location.search);
  const state = {
    q: params.get('q') || '',
    category: params.get('category') || 'all',
    status: params.get('status') || 'all',
  };

  const search = $('#search');
  const results = $('#results');
  const count = $('#results-count');
  search.value = state.q;

  function syncControls() {
    $$('#cats .cat-tile').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.category === state.category)));
    $$('#status-filter button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.status === state.status)));
    $('#results-title').textContent = state.category === 'all' ? 'All equipment' : state.category;
  }
  function syncUrl() {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.category !== 'all') p.set('category', state.category);
    if (state.status !== 'all') p.set('status', state.status);
    const qs = p.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }

  // Статистика, полоски и кольцо доступности
  async function loadOverview() {
    const [stats, all] = await Promise.all([API.getStats(), API.listEquipment()]);
    const total = stats.total || 1;
    ['available', 'on_loan'].forEach((k) => {
      $(`#stat-${k}`).textContent = stats[k];
      $(`#bar-${k}`).style.width = `${(stats[k] / total) * 100}%`;
    });
    $('#stat-total').textContent = stats.total;
    $('#bar-total').style.width = '100%';

    const ring = $('#ring');
    $('#ring-num').textContent = stats.available;
    $('#ring-total').textContent = stats.total;
    ring.setAttribute('aria-label', `${stats.available} of ${stats.total} units available`);
    requestAnimationFrame(() => ring.style.setProperty('--p', Math.round((stats.available / total) * 100)));

    // Количество единиц в каждой категории
    $('[data-count="all"]').textContent = `${all.length} units`;
    $$('[data-count]').forEach((el) => {
      if (el.dataset.count === 'all') return;
      const n = all.filter((e) => API.categoryMatches(e.category, el.dataset.count)).length;
      el.textContent = `${n} unit${n === 1 ? '' : 's'}`;
    });
  }

  let requestId = 0; // защита от «гонки», если пользователь быстро печатает
  async function load() {
    const id = ++requestId;
    count.textContent = 'Searching…';
    results.setAttribute('aria-busy', 'true');
    if (!results.children.length) results.innerHTML = skeleton(4);
    try {
      const items = await API.listEquipment(state);
      if (id !== requestId) return;
      count.textContent = `${items.length} item${items.length === 1 ? '' : 's'} found`;
      if (!items.length) {
        const filtered = state.q || state.category !== 'all' || state.status !== 'all';
        results.innerHTML = emptyState('Nothing matches', 'Try a different search, category or status.',
          filtered ? '<button type="button" class="btn btn--ghost" id="clear-filters">Clear filters</button>' : '');
        $('#clear-filters')?.addEventListener('click', clearFilters);
      } else {
        results.innerHTML = `<ul class="grid">${items.map((it, i) => `<li>${equipmentCard(it, i)}</li>`).join('')}</ul>`;
      }
    } catch (err) {
      if (id !== requestId) return;
      count.textContent = '';
      results.innerHTML = errorState(err);
      results.querySelector('[data-retry]')?.addEventListener('click', load);
    } finally {
      results.removeAttribute('aria-busy');
    }
  }

  function update() { syncControls(); syncUrl(); load(); }
  function clearFilters() {
    state.q = ''; state.category = 'all'; state.status = 'all';
    search.value = '';
    update();
  }

  search.addEventListener('input', debounce(() => { state.q = search.value.trim(); update(); }, 300));
  $('#search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    state.q = search.value.trim();
    update();
    $('#results-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $$('.hint-btn').forEach((b) => b.addEventListener('click', () => {
    search.value = b.dataset.hint; state.q = b.dataset.hint; update();
    $('#results-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  $$('#cats .cat-tile').forEach((t) => t.addEventListener('click', () => { state.category = t.dataset.category; update(); }));
  $$('#status-filter button').forEach((b) => b.addEventListener('click', () => { state.status = b.dataset.status; update(); }));

  syncControls();
  loadOverview().catch(err => { count.textContent = err.message; });
  load();
})();
