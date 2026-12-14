/* Профиль: данные пользователя, статистика, текущие выдачи, настройки.
   Для координатора — быстрые инструменты: добавить технику, инвентарь, заявки. */
(function () {
  const user = UI.requireAuth();
  if (!user) return;
  const { $, $$, esc, stamp, icon, iconFor, timeAgo, emptyState, confirmDialog, toast, setTheme } = UI;

  $('#profile-name').textContent = user.name;
  $('#profile-email').textContent = user.email;
  $('#profile-initials').textContent = user.name.split(' ').map((p) => p[0]).join('');
  $('#profile-role').innerHTML = `${icon(user.role === 'coordinator' ? 'shield' : 'user')} ${esc(user.role)}`;

  async function loadLoans() {
    const loans = await API.listMyLoans();
    const active = loans.filter((l) => l.status === 'requested' || l.status === 'issued');
    $('#ps-total').textContent = loans.length;
    $('#ps-active').textContent = active.length;
    $('#ps-returned').textContent = loans.filter((l) => l.status === 'returned').length;
    $('#ps-closed').textContent = loans.filter((l) => l.status === 'rejected' || l.status === 'cancelled').length;

    const box = $('#current-loans');
    if (!active.length) {
      box.innerHTML = emptyState('No active loans', 'Find something in the catalogue.', '<a href="catalogue.html" class="btn btn--primary btn--sm">Browse</a>');
      return;
    }
    box.innerHTML = `<ul class="mini-list">${active.map((l) => `
      <li class="mini-item">
        <span class="mini-item__icon" aria-hidden="true">${icon(iconFor(l.equipment?.category))}</span>
        <span class="mini-item__body">
          <a class="mini-item__title" href="equipment.html?id=${encodeURIComponent(l.equipment?.id || '')}">${esc(l.equipment?.name || 'Deleted item')}</a>
          <span class="mini-item__sub">${esc(l.equipment?.assetTag || '')} · requested ${timeAgo(l.requestedAt)}</span>
        </span>
        ${stamp(l.status, 'sm')}
      </li>`).join('')}</ul>`;
  }

  async function loadTools() {
    if (user.role !== 'coordinator') return;
    const [items, loans] = await Promise.all([API.listEquipment(), API.listLoans()]);
    $('#tool-units').textContent = items.length;
    $('#tool-pending').textContent = loans.filter((l) => l.status === 'requested').length;
    $('#tool-issued').textContent = loans.filter((l) => l.status === 'issued').length;
  }

  $$('[data-theme-choice]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeChoice)));
  $('#profile-logout').addEventListener('click', () => { API.logout(); location.href = 'index.html'; });
  $('#reset-demo').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Reset demo data?',
      description: 'All equipment and loans will be restored to the original demo state.',
      confirmLabel: 'Reset data', tone: 'danger',
    });
    if (ok === null) return;
    API.resetDemoData();
    toast('Demo data restored.');
    loadLoans(); loadTools();
  });

  loadLoans().catch((err) => { $('#current-loans').innerHTML = UI.errorState(err, false); });
  loadTools().catch(() => {});
})();
