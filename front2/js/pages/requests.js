/* Координатор: заявки — выдать (Issue), отклонить (Reject), принять возврат (Mark returned) */
(function () {
  if (!UI.requireAuth({ coordinator: true })) return;
  const { $, $$, esc, stamp, timeAgo, formatDateTime, emptyState, errorState, toast, confirmDialog, icon, iconFor } = UI;
  const content = $('#content');
  const LABELS = { requested: 'Pending', issued: 'On loan', all: 'All' };
  let tab = 'requested';
  let loans = [];

  function row(loan) {
    const eq = loan.equipment;
    let actions = '';
    if (loan.status === 'requested') {
      actions = `
        <button type="button" class="btn btn--ok btn--sm" data-action="issue" data-id="${esc(loan.id)}"
          aria-label="Issue ${esc(eq?.name)} to ${esc(loan.user?.name)}">${icon('check')} Issue</button>
        <button type="button" class="btn btn--ghost btn--sm" data-action="reject" data-id="${esc(loan.id)}"
          aria-label="Reject request from ${esc(loan.user?.name)}">Reject</button>`;
    } else if (loan.status === 'issued') {
      actions = `<button type="button" class="btn btn--primary btn--sm" data-action="return" data-id="${esc(loan.id)}"
          aria-label="Mark ${esc(eq?.name)} as returned">${icon('return')} Mark returned</button>`;
    }
    return `
      <tr>
        <td data-label="Item"><div class="cell-item"><span class="cell-item__icon" aria-hidden="true">${icon(iconFor(eq?.category))}</span><div><span class="mono small muted">${esc(eq?.assetTag)}</span><br />
          ${eq ? `<a href="equipment.html?id=${encodeURIComponent(eq.id)}">${esc(eq.name)}</a>` : 'Deleted item'}</div></div></td>
        <td data-label="Borrower"><div class="cell-user"><span class="avatar" aria-hidden="true">${esc((loan.user?.name || '?').split(' ').map((p) => p[0]).join(''))}</span><div>${esc(loan.user?.name)}<br /><span class="muted small">${esc(loan.user?.email)}</span></div></div></td>
        <td data-label="Purpose" class="purpose">${esc(loan.purpose)}</td>
        <td data-label="Requested"><time datetime="${esc(loan.requestedAt)}" title="${formatDateTime(loan.requestedAt)}">${timeAgo(loan.requestedAt)}</time></td>
        <td data-label="Status">${stamp(loan.status, 'sm')}</td>
        <td class="actions">${actions}</td>
      </tr>`;
  }

  function render() {
    ['requested', 'issued', 'all'].forEach((k) => {
      $(`#count-${k}`).textContent = loans.filter((l) => k === 'all' || l.status === k).length;
    });
    $$('.segmented button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));

    const rows = loans.filter((l) => tab === 'all' || l.status === tab);
    if (!rows.length) {
      content.innerHTML = emptyState(
        tab === 'requested' ? 'Inbox zero' : 'Nothing here',
        tab === 'requested' ? 'No requests are waiting for approval.' : 'No loans match this filter.',
      );
      return;
    }
    content.innerHTML = `
      <div class="table-wrap">
        <table class="table table--stack">
          <caption class="sr-only">Loan requests, ${LABELS[tab]}</caption>
          <thead>
            <tr>
              <th scope="col">Item</th><th scope="col">Borrower</th><th scope="col">Purpose</th>
              <th scope="col">Requested</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>${rows.map(row).join('')}</tbody>
        </table>
      </div>`;
    $$('[data-action]', content).forEach((b) => b.addEventListener('click', () => handle(b.dataset.action, b.dataset.id)));
  }

  async function handle(action, id) {
    const loan = loans.find((l) => l.id === id);
    if (!loan) return;
    try {
      if (action === 'issue') {
        await API.approveLoan(id);
        toast(`${loan.equipment.assetTag} issued to ${loan.user.name}.`);
      } else if (action === 'reject') {
        const note = await confirmDialog({
          title: 'Reject this request?',
          description: `${loan.user?.name} asked for ${loan.equipment?.name}. They will see your reason.`,
          confirmLabel: 'Reject request', tone: 'danger',
          noteLabel: 'Reason (optional)', notePlaceholder: 'e.g. Reserved for exams this week',
        });
        if (note === null) return;
        await API.rejectLoan(id, note);
        toast('Request rejected.');
      } else if (action === 'return') {
        const note = await confirmDialog({
          title: 'Confirm return',
          description: `${loan.equipment?.name} (${loan.equipment?.assetTag}) from ${loan.user?.name} becomes available again.`,
          confirmLabel: 'Mark returned',
          noteLabel: 'Condition note (optional)', notePlaceholder: 'e.g. Lens cap missing',
        });
        if (note === null) return;
        await API.returnLoan(id, note);
        toast(`${loan.equipment.assetTag} is back on the shelf.`);
      }
    } catch (err) {
      toast(err.message, 'error');
    }
    load();
  }

  async function load() {
    try {
      loans = await API.listLoans();
      render();
    } catch (err) {
      content.innerHTML = errorState(err);
      content.querySelector('[data-retry]')?.addEventListener('click', load);
    }
  }

  $$('.segmented button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
  load();
})();
