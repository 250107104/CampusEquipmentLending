import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ASSET_TAG_PATTERN, CATEGORIES, CONDITIONS } from '../../api';
import { usePageTitle } from '../../hooks/usePageTitle.js';
import { useToast } from '../../components/Toast.jsx';
import Field from '../../components/Field.jsx';
import { ErrorState, Loading } from '../../components/States.jsx';

const EMPTY = { assetTag: '', name: '', category: '', location: '', condition: 'good', description: '' };
const FIELD_ORDER = ['assetTag', 'name', 'category', 'location', 'condition', 'description'];
const LABELS = { assetTag: 'Asset tag', name: 'Name', category: 'Category', location: 'Location', condition: 'Condition', description: 'Description' };

// Клиентская проверка — та же, что на сервере, чтобы ошибки появлялись сразу.
function validate(v) {
  const e = {};
  if (!ASSET_TAG_PATTERN.test(v.assetTag.trim().toUpperCase())) e.assetTag = 'Use the format ABC-0123.';
  if (!v.name.trim()) e.name = 'Name is required.';
  if (!v.category) e.category = 'Choose a category.';
  if (!v.location.trim()) e.location = 'Location is required.';
  if (!v.condition) e.condition = 'Choose a condition.';
  return e;
}

export default function EquipmentFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  usePageTitle(editing ? 'Edit equipment' : 'Add equipment');
  const navigate = useNavigate();
  const toast = useToast();
  const summaryRef = useRef(null);

  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [loadState, setLoadState] = useState({ loading: editing, error: null });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editing) return;
    api.getEquipment(id).then(
      (item) => { setValues({ ...EMPTY, ...item }); setLoadState({ loading: false, error: null }); },
      (error) => setLoadState({ loading: false, error }),
    );
  }, [id, editing]);

  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validate(values);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      // Сводка ошибок получает фокус — скринридер сразу зачитает, что исправить.
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setBusy(true);
    try {
      const saved = editing ? await api.updateEquipment(id, values) : await api.createEquipment(values);
      toast(editing ? `${saved.assetTag} updated.` : `${saved.assetTag} added to the catalogue.`);
      navigate('/manage');
    } catch (err) {
      if (err.fields) { setErrors(err.fields); requestAnimationFrame(() => summaryRef.current?.focus()); }
      else toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loadState.loading) return <Loading label="Loading item…" />;
  if (loadState.error) return <ErrorState error={loadState.error} />;

  const errorList = FIELD_ORDER.filter((k) => errors[k]);

  return (
    <>
      <nav aria-label="Breadcrumb" className="crumbs">
        <ol>
          <li><Link to="/manage">Inventory</Link></li>
          <li aria-current="page">{editing ? values.assetTag || 'Edit' : 'New item'}</li>
        </ol>
      </nav>

      <header className="page-head">
        <div>
          <p className="eyebrow">Coordinator</p>
          <h1>{editing ? 'Edit equipment' : 'Add equipment'}</h1>
        </div>
      </header>

      <div className="form-layout">
        <form className="panel stack" onSubmit={handleSubmit} noValidate>
          {errorList.length > 0 && (
            <div className="alert alert--error" role="alert" tabIndex={-1} ref={summaryRef}>
              <strong>Please fix {errorList.length} field{errorList.length > 1 ? 's' : ''}:</strong>
              <ul>
                {errorList.map((k) => <li key={k}><a href={`#${k}`}>{LABELS[k]}: {errors[k]}</a></li>)}
              </ul>
            </div>
          )}

          <div className="form-grid">
            <Field id="assetTag" label="Asset tag" hint="Printed on the sticker, e.g. CAM-0042" error={errors.assetTag} required>
              <input className="mono upper" value={values.assetTag} onChange={set('assetTag')} autoComplete="off" spellCheck={false} />
            </Field>
            <Field id="name" label="Name" error={errors.name} required>
              <input value={values.name} onChange={set('name')} autoComplete="off" />
            </Field>
            <Field id="category" label="Category" error={errors.category} required>
              <select value={values.category} onChange={set('category')}>
                <option value="">Choose…</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field id="location" label="Location" hint="Room or desk where it is picked up" error={errors.location} required>
              <input value={values.location} onChange={set('location')} />
            </Field>
          </div>

          <fieldset className="radio-cards" aria-describedby={errors.condition ? 'condition-error' : undefined}>
            <legend className="field__label">Condition <span className="field__req" aria-hidden="true">*</span></legend>
            {CONDITIONS.map((c) => (
              <label key={c} className="radio-card">
                <input type="radio" name="condition" value={c} checked={values.condition === c} onChange={set('condition')} />
                <span>{c}</span>
              </label>
            ))}
            {errors.condition && <p id="condition-error" className="field__error">{errors.condition}</p>}
          </fieldset>

          <Field id="description" label="Description" hint="What's in the kit, accessories, notes">
            <textarea rows={4} value={values.description} onChange={set('description')} />
          </Field>

          <div className="form-actions">
            <Link to="/manage" className="btn btn--ghost">Cancel</Link>
            <button type="submit" className="btn btn--primary" disabled={busy} aria-busy={busy}>
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Add to catalogue'}
            </button>
          </div>
        </form>

        {/* Живое превью бирки — видно, как предмет будет выглядеть в каталоге */}
        <aside className="preview" aria-label="Preview">
          <p className="eyebrow">Live preview</p>
          <div className="tag-card tag-card--available" aria-hidden="true">
            <div className="tag-card__top">
              <span className="tag-card__glyph">◆</span>
              <span className="tag-card__asset">{values.assetTag.toUpperCase() || 'ABC-0000'}</span>
            </div>
            <p className="tag-card__title">{values.name || 'Item name'}</p>
            <p className="tag-card__meta"><span>{values.category || 'Category'}</span><span>·</span><span>{values.location || 'Location'}</span></p>
            <div className="tag-card__perf" />
            <div className="tag-card__bottom">
              <span className="tag-card__cond">Condition: <strong>{values.condition}</strong></span>
              <span className="stamp stamp--available stamp--md">Available</span>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
