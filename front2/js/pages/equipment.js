/* Страница предмета: описание, заявка на выдачу, отмена своей заявки */
(function () {
  const user = UI.requireAuth();
  if (!user) return;
  const { $, esc, stamp, errorState, loading, formatDateTime, icon, iconFor, conditionMeter, setFieldError, toast, setTitle } = UI;
  const id = UI.param('id');
  const content = $('#content');
  const isCoordinator = user.role === 'coordinator';
  const PURPOSE_MAX = 280;

  function borrowPanel(item) {
    const loan = item.activeLoan;
    let html = '';
    if (item.status === 'available') {
      html += `
        <form id="request-form" class="stack" novalidate>
          <div class="field">
            <label for="purpose" class="field__label">What will you use it for? <span class="field__req" aria-hidden="true">*</span></label>
            <p class="field__hint" id="purpose-hint">Course, project or event — helps the coordinator decide.</p>
            <textarea id="purpose" rows="4" maxlength="${PURPOSE_MAX}" required aria-describedby="purpose-hint"></textarea>
          </div>
          <p class="counter-text" id="purpose-count" aria-live="polite">0/${PURPOSE_MAX}</p>
          <button type="submit" class="btn btn--primary btn--block btn--lg" id="request-btn">Request this item</button>
          <p class="muted small">Pick-up happens at ${esc(item.location)} once the coordinator issues it.</p>
        </form>`;
    }
    if (loan?.mine) {
      html += `
        <div class="notice notice--mine">${icon('check')}<div>
          <p>${loan.status === 'requested'
            ? `You requested this item ${formatDateTime(loan.requestedAt)}. Waiting for the coordinator.`
            : `You have this item since ${formatDateTime(loan.issuedAt)}. Return it to the coordinator.`}</p>
          ${loan.status === 'requested' ? '<button type="button" class="btn btn--ghost btn--sm" id="cancel-btn">Cancel my request</button>' : ''}
        </div></div>`;
    }
    if (loan && !loan.mine) {
      // Чужую выдачу студент видит без подробностей, координатор — с именем
      html += `
        <div class="notice">${icon('info')}<div>
          <p>${loan.status === 'requested' ? 'Someone has already requested this item.' : 'This item is currently on loan.'}
          Each unit can only have one active loan.</p>
          ${isCoordinator && loan.user ? `<p class="small">Borrower: <strong>${esc(loan.user.name)}</strong> · “${esc(loan.purpose)}” <a href="requests.html">Open requests →</a></p>` : ''}
        </div></div>`;
    }
    return html;
  }

  function render(item) {
    setTitle(item.name);
    $('#crumb-current').textContent = item.name;
    content.innerHTML = `
      <div class="detail">
        <article class="detail__main glass tag-card--${esc(item.status)}" data-cat="${esc(item.category)}">
          <div class="tag-card__media detail__media">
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
              <div><span class="spec__icon">${icon('pin')}</span><span><dt>Location</dt><dd>${esc(item.location)}</dd></span></div>
              <div><span class="spec__icon">${icon(iconFor(item.category))}</span><span><dt>Category</dt><dd>${esc(item.category)}</dd></span></div>
              <div><span class="spec__icon">${icon('shield')}</span><span><dt>Condition</dt><dd>${esc(item.condition)}</dd></span></div>
            </dl>
            ${conditionMeter(item.condition)}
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
      const purpose = $('#purpose');
      const counter = $('#purpose-count');
      purpose.addEventListener('input', () => {
        counter.textContent = `${purpose.value.length}/${PURPOSE_MAX}`;
        if (purpose.getAttribute('aria-invalid')) setFieldError(purpose, null);
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (purpose.value.trim().length < 10) {
          setFieldError(purpose, 'Tell us a bit more (at least 10 characters).');
          purpose.focus();
          return;
        }
        const btn = $('#request-btn');
        btn.disabled = true; btn.textContent = 'Sending…';
        try {
          await API.requestLoan(item.id, { purpose: purpose.value });
          toast('Request sent. The coordinator will review it.');
        } catch (err) {
          if (err.fields?.purpose) { setFieldError(purpose, err.fields.purpose); btn.disabled = false; btn.textContent = 'Request this item'; return; }
          toast(err.message, 'error');
        }
        load();
      });
    }
    $('#cancel-btn')?.addEventListener('click', async () => {
      try { await API.cancelRequest(item.activeLoan.id); toast('Request cancelled.'); }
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
