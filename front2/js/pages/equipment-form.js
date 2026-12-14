/* Координатор: форма добавления / редактирования техники */
(function () {
  if (!UI.requireAuth({ coordinator: true })) return;
  const { $, $$, esc, setFieldError, toast, setTitle, errorState, iconFor, CONDITION_LEVEL } = UI;
  const id = UI.param('id');
  const editing = Boolean(id);
  const form = $('#equipment-form');
  const summary = $('#error-summary');
  const LABELS = { assetTag: 'Asset tag', name: 'Name', category: 'Category', location: 'Location', condition: 'Condition' };
  const ORDER = ['assetTag', 'name', 'category', 'location', 'condition'];

  const fields = {
    assetTag: $('#assetTag'), name: $('#name'), category: $('#category'),
    location: $('#location'), description: $('#description'),
  };
  const conditionBox = $('#condition');
  const getCondition = () => form.querySelector('input[name="condition"]:checked')?.value || '';

  function values() {
    return {
      assetTag: fields.assetTag.value.trim().toUpperCase(),
      name: fields.name.value, category: fields.category.value,
      location: fields.location.value, condition: getCondition(),
      description: fields.description.value,
    };
  }

  // Клиентская проверка — те же правила, что на сервере
  function validate(v) {
    const e = {};
    if (!API.ASSET_TAG_PATTERN.test(v.assetTag)) e.assetTag = 'Use the format ABC-0123.';
    if (!v.name.trim()) e.name = 'Name is required.';
    if (!v.category) e.category = 'Choose a category.';
    if (!v.location.trim()) e.location = 'Location is required.';
    if (!v.condition) e.condition = 'Choose a condition.';
    return e;
  }

  function showErrors(errors) {
    ORDER.forEach((k) => setFieldError(k === 'condition' ? conditionBox : fields[k], errors[k]));
    const list = ORDER.filter((k) => errors[k]);
    if (!list.length) { summary.hidden = true; return; }
    // Сводка со ссылками на поля получает фокус — скринридер сразу зачитает ошибки
    summary.innerHTML = `<strong>Please fix ${list.length} field${list.length > 1 ? 's' : ''}:</strong>
      <ul>${list.map((k) => `<li><a href="#${k}">${LABELS[k]}: ${esc(errors[k])}</a></li>`).join('')}</ul>`;
    summary.hidden = false;
    summary.focus();
  }

  // Живое превью бирки
  function preview() {
    const v = values();
    $('#pv-tag').textContent = v.assetTag || 'ABC-0000';
    $('#pv-name').textContent = v.name || 'Item name';
    $('#pv-category').textContent = v.category || 'Category';
    $('#pv-location').textContent = v.location || 'Location';
    $('#pv-condition').textContent = v.condition;
    $('#pv-meter').dataset.level = CONDITION_LEVEL[v.condition] || 0;
    $('#pv-icon').setAttribute('href', `#i-${v.category ? iconFor(v.category) : 'box'}`);
    $('#pv-card').dataset.cat = v.category;
  }

  form.addEventListener('input', (e) => {
    preview();
    const t = e.target;
    if (t.getAttribute('aria-invalid')) setFieldError(t, null);
    if (t.name === 'condition') setFieldError(conditionBox, null);
  });
  form.addEventListener('change', preview);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = values();
    const errors = validate(v);
    if (Object.keys(errors).length) { showErrors(errors); return; }
    const btn = $('#submit-btn');
    const text = btn.querySelector('span');
    const label = text.textContent;
    btn.disabled = true; text.textContent = 'Saving…';
    try {
      const saved = editing ? await API.updateEquipment(id, v) : await API.createEquipment(v);
      // Уведомление после перехода показываем через sessionStorage
      sessionStorage.setItem('sdu.flash', editing ? `${saved.assetTag} updated.` : `${saved.assetTag} added to the catalogue.`);
      location.href = 'manage.html';
    } catch (err) {
      if (err.fields) showErrors(err.fields); else toast(err.message, 'error');
      btn.disabled = false; text.textContent = label;
    }
  });

  async function loadItem() {
    setTitle('Edit equipment');
    $('#form-title').textContent = 'Edit equipment';
    $('#submit-btn span').textContent = 'Save changes';
    $('#submit-btn use').setAttribute('href', '#i-check');
    $('#form-lead').textContent = 'Update details of this unit.';
    try {
      const item = await API.getEquipment(id);
      $('#crumb-current').textContent = item.assetTag;
      Object.keys(fields).forEach((k) => { fields[k].value = item[k] || ''; });
      $$('input[name="condition"]').forEach((r) => { r.checked = r.value === item.condition; });
      preview();
    } catch (err) {
      $('.form-layout').innerHTML = errorState(err, false);
    }
  }

  if (editing) loadItem(); else setTitle('Add equipment');
  preview();
})();
