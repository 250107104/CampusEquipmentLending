/* Координатор: список техники, редактирование, удаление */
(function () {
  if (!UI.requireAuth({ coordinator: true })) return;
  const { $, $$, esc, stamp, emptyState, errorState, toast, confirmDialog, icon, iconFor } = UI;
  const content = $('#content');
  const search = $('#inv-search');
  let items = [];

  function render() {
    const needle = search.value.trim().toLowerCase();
    const rows = items.filter((e) => !needle || `${e.name} ${e.assetTag} ${e.category}`.toLowerCase().includes(needle));
    if (!rows.length) {
      content.innerHTML = emptyState('No equipment', needle ? 'No items match your filter.' : 'The catalogue is empty.',
        '<a href="equipment-form.html" class="btn btn--primary">Add an item</a>');
      return;
    }
    content.innerHTML = `
      <div class="table-wrap">
        <table class="table table--stack">
          <caption class="sr-only">All equipment units</caption>
          <thead>
            <tr>
              <th scope="col">Asset tag</th><th scope="col">Name</th><th scope="col">Category</th>
              <th scope="col">Location</th><th scope="col">Condition</th><th scope="col">Status</th>
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>${rows.map((e) => `
            <tr>
              <td data-label="Asset tag" class="mono">${esc(e.assetTag)}</td>
              <td data-label="Name"><div class="cell-item"><span class="cell-item__icon" aria-hidden="true">${icon(iconFor(e.category))}</span><a href="equipment.html?id=${encodeURIComponent(e.id)}">${esc(e.name)}</a></div></td>
              <td data-label="Category">${esc(e.category)}</td>
              <td data-label="Location">${esc(e.location)}</td>
              <td data-label="Condition">${esc(e.condition)}</td>
              <td data-label="Status">${stamp(e.status, 'sm')}</td>
              <td class="actions">
                <a href="equipment-form.html?id=${encodeURIComponent(e.id)}" class="btn btn--ghost btn--sm" aria-label="Edit ${esc(e.name)}">${icon('edit')} Edit</a>
                <button type="button" class="btn btn--danger-ghost btn--sm" data-delete="${esc(e.id)}"
                  ${e.status !== 'available' ? 'disabled title="Items with an active loan cannot be deleted"' : ''}
                  aria-label="Delete ${esc(e.name)}">${icon('trash')}</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
    $$('[data-delete]', content).forEach((b) => b.addEventListener('click', () => remove(b.dataset.delete)));
  }

  async function remove(id) {
    const item = items.find((e) => e.id === id);
    const ok = await confirmDialog({
      title: 'Delete this item?',
      description: `${item.name} (${item.assetTag}) will be removed from the catalogue. This cannot be undone.`,
      confirmLabel: 'Delete item', tone: 'danger',
    });
    if (ok === null) return;
    try { await API.deleteEquipment(id); toast(`${item.assetTag} removed from the catalogue.`); }
    catch (err) { toast(err.message, 'error'); }
    load();
  }

  async function load() {
    try {
      items = await API.listEquipment();
      render();
    } catch (err) {
      content.innerHTML = errorState(err);
      content.querySelector('[data-retry]')?.addEventListener('click', load);
    }
  }

  search.addEventListener('input', render);
  load();
})();
