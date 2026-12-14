/* Страница предмета: описание, заявка на выдачу, отмена своей заявки */
(async function () {
  const user = await UI.requireAuth();
  if (!user) return;
  const { $, esc, stamp, errorState, loading, formatDateTime, icon, iconFor, conditionMeter, setFieldError, toast, setTitle } = UI;
  const id = UI.param('id');
  const content = $('#content');
  const isCoordinator = user.role === 'coordinator';
  function borrowPanel(item) {
    const loan = item.myLoan;
    let html = '';
    if (item.status === 'available' && !loan) html += `<form id="request-form" class="stack"><p>Submit a request. The coordinator decides who receives the unit.</p><button type="submit" class="btn btn--primary btn--block btn--lg" id="request-btn">Request this item</button></form>`;
    if (loan) html += `<div class="notice notice--mine">${icon('check')}<div><p>${loan.status === 'requested' ? 'Your request is pending.' : 'You have this item. Return it to the coordinator.'}</p>${loan.status === 'requested' ? '<button type="button" class="btn btn--ghost btn--sm" id="cancel-btn">Cancel my request</button>' : ''}</div></div>`;
    if (item.status === 'on_loan' && loan?.status !== 'issued') html += `<div class="notice">${icon('info')}<p>This item is currently on loan.</p></div>`;
    if (item.status === 'retired') html += '<p>This unit is no longer in the catalogue.</p>';
    return html;
  }

  function render(item) {
    setTitle(item.name);
    $('#crumb-current').textContent = item.name;
    content.innerHTML = `
      <div class="detail">
        <article class="detail__main glass tag-card--${esc(item.status)}" data-cat="${esc(item.category)}">
          <div class="tag-card__media detail__media">
            ${item.imageUrl ? `<img class="tag-card__photo" src="${esc(item.imageUrl)}" alt="${esc(item.name)}">` : ''}
            <span class="tag-card__asset">${esc(item.assetTag)}</span>
            ${stamp(item.status, 'lg')}
            ${icon(iconFor(item.category), 'tag-card__icon')}
          </div>
          <div class="detail__info">
            <p class="eyebrow">${esc(item.category)}</p>
            <h1 class="detail__title">${esc(item.name)}</h1>
            <p class="detail__desc">${esc(item.description || 'No description yet.')}</p>
            <dl class="specs">
              <div><span class="spec__icon">${icon('tag')}</span><span><dt>Asset tag</dt><dd class="mono">${esc(item.assetTag)}</dd></span></div>
              <div><span class="spec__icon">${icon(iconFor(item.category))}</span><span><dt>Category</dt><dd>${esc(item.category)}</dd></span></div>
            </dl>
            ${isCoordinator ? `<p style="margin-top:1.25rem"><a href="equipment-form.html?id=${encodeURIComponent(item.id)}" class="btn btn--ghost btn--sm">${icon('edit')} Edit item</a></p>` : ''}
          </div>
        </article>
        <aside class="panel panel--sticky" aria-labelledby="borrow-title">
          <h2 id="borrow-title" class="panel__title">${icon('spark')} Borrow this item</h2>
          ${borrowPanel(item)}
        </aside>
      </div>`;
    bind(item);
  }

  function bind(item) {
    const form = $('#request-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('#request-btn');
        btn.disabled = true; btn.textContent = 'Sending…';
        try {
          await API.requestLoan(item.id);
          toast('Request sent. The coordinator will review it.');
        } catch (err) {
          toast(err.message, 'error');
        }
        load();
      });
    }
    $('#cancel-btn')?.addEventListener('click', async () => {
      try { await API.cancelRequest(item.myLoan.id); toast('Request cancelled.'); }
      catch (err) { toast(err.message, 'error'); }
      load();
    });
  }

  async function load() {
    try {
      render(await API.getEquipment(id));
    } catch (err) {
      content.innerHTML = errorState(err, err.status !== 404);
      content.querySelector('[data-retry]')?.addEventListener('click', () => { content.innerHTML = loading(); load(); });
    }
  }

  load();
})();
