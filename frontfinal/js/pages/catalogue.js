/* Каталог: поиск, фильтры, карточки */
(function () {
  if (!UI.requireAuth()) return;
  const { $, $$, equipmentCard, skeleton, emptyState, errorState, debounce } = UI;

  // Фильтры хранятся в адресе (?q=&category=&status=) — ссылкой можно поделиться
  const params = new URLSearchParams(location.search);
  const state = {
    q: params.get('q') || '',
    category: params.get('category') || 'all',
    status: params.get('status') || 'all',
  };

  const search = $('#search');
  const status = $('#status');
  const results = $('#results');
  const count = $('#results-count');
  search.value = state.q;
  status.value = state.status;

  function syncChips() {
    $$('#chips .chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.category === state.category)));
  }
  function syncUrl() {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.category !== 'all') p.set('category', state.category);
    if (state.status !== 'all') p.set('status', state.status);
    const qs = p.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }

  async function loadStats() {
    const s = await API.getStats();
    ['available', 'reserved', 'on_loan'].forEach((k) => { $(`#stat-${k}`).textContent = s[k]; });
  }

  let requestId = 0; // защита от «гонки», если пользователь быстро печатает
  async function load() {
    const id = ++requestId;
    count.textContent = 'Searching…';
    results.setAttribute('aria-busy', 'true');
    if (!results.children.length) results.innerHTML = skeleton();
    try {
      const items = await API.listEquipment(state);
      if (id !== requestId) return;
      count.textContent = `${items.length} item${items.length === 1 ? '' : 's'}`;
      if (!items.length) {
        const filtered = state.q || state.category !== 'all' || state.status !== 'all';
        results.innerHTML = emptyState('Nothing matches', 'Try a different search or category.',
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

  function update() { syncChips(); syncUrl(); load(); }
  function clearFilters() {
    state.q = ''; state.category = 'all'; state.status = 'all';
    search.value = ''; status.value = 'all';
    update();
  }

  $('#filters').addEventListener('submit', (e) => e.preventDefault());
  search.addEventListener('input', debounce(() => { state.q = search.value.trim(); update(); }, 300));
  status.addEventListener('change', () => { state.status = status.value; update(); });
  $$('#chips .chip').forEach((chip) => chip.addEventListener('click', () => { state.category = chip.dataset.category; update(); }));

  syncChips();
  loadStats();
  load();
})();
