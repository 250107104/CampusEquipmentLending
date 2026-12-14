/* Мои выдачи: активные и история */
(function () {
  if (!UI.requireAuth()) return;
  const { $, $$, esc, stamp, loanTrack, timeAgo, emptyState, errorState, toast, icon, iconFor } = UI;
  const content = $('#content');
  const isActive = (l) => l.status === 'requested' || l.status === 'issued';
  let tab = 'active';
  let loans = [];

  function render() {
    $('#count-active').textContent = loans.filter(isActive).length;
    $('#count-history').textContent = loans.filter((l) => !isActive(l)).length;
    $$('.segmented button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));

    const list = loans.filter((l) => (tab === 'active' ? isActive(l) : !isActive(l)));
    if (!list.length) {
      content.innerHTML = emptyState(
        tab === 'active' ? 'No active loans' : 'No history yet',
        tab === 'active' ? 'Request an item from the catalogue and it will show up here.' : 'Returned, rejected and cancelled loans will appear here.',
        '<a href="catalogue.html" class="btn btn--primary">Browse the catalogue</a>',
      );
      return;
    }
    content.innerHTML = `<ul class="loan-list">${list.map((loan) => `
      <li class="loan">
        <div class="loan__head">
          <div class="loan__main">
            <span class="loan__icon" aria-hidden="true">${icon(iconFor(loan.equipment?.category))}</span>
            <div>
            <span class="loan__asset">${esc(loan.equipment?.assetTag)}</span>
            <h2 class="loan__title">${loan.equipment
              ? `<a href="equipment.html?id=${encodeURIComponent(loan.equipment.id)}">${esc(loan.equipment.name)}</a>`
              : 'Deleted item'}</h2>
            <p class="muted small">Requested ${timeAgo(loan.requestedAt)} · “${esc(loan.purpose)}”</p>
            </div>
          </div>
          ${stamp(loan.status)}
        </div>
        ${loanTrack(loan)}
        ${loan.note ? `<p class="loan__note">${icon('info')}<span><strong>Coordinator:</strong> ${esc(loan.note)}</span></p>` : ''}
        ${loan.status === 'requested' ? `<button type="button" class="btn btn--ghost btn--sm" data-cancel="${esc(loan.id)}">Cancel request</button>` : ''}
      </li>`).join('')}</ul>`;

    $$('[data-cancel]', content).forEach((b) => b.addEventListener('click', async () => {
      try { await API.cancelRequest(b.dataset.cancel); toast('Request cancelled.'); }
      catch (err) { toast(err.message, 'error'); }
      load();
    }));
  }

  async function load() {
    try {
      loans = await API.listMyLoans();
      render();
    } catch (err) {
      content.innerHTML = errorState(err);
      content.querySelector('[data-retry]')?.addEventListener('click', load);
    }
  }

  $$('.segmented button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
  load();
})();
