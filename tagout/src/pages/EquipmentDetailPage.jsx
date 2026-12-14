import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useToast } from '../components/Toast.jsx';
import Field from '../components/Field.jsx';
import StatusStamp from '../components/StatusStamp.jsx';
import { ErrorState, Loading } from '../components/States.jsx';
import { CATEGORY_GLYPH, formatDateTime } from '../utils/format.js';

const PURPOSE_MAX = 280;

export default function EquipmentDetailPage() {
  const { id } = useParams();
  const { isCoordinator } = useAuth();
  const toast = useToast();
  const { data: item, error, loading, reload } = useAsync(() => api.getEquipment(id), [id]);
  usePageTitle(item?.name || 'Equipment');

  const [purpose, setPurpose] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submitRequest(e) {
    e.preventDefault();
    setFieldError(null);
    if (purpose.trim().length < 10) {
      setFieldError('Tell us a bit more (at least 10 characters).');
      document.getElementById('purpose')?.focus();
      return;
    }
    setBusy(true);
    try {
      await api.requestLoan(id, { purpose });
      toast('Request sent. The coordinator will review it.');
      setPurpose('');
      reload();
    } catch (err) {
      if (err.fields?.purpose) setFieldError(err.fields.purpose);
      else toast(err.message, 'error');
      reload();
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    try {
      await api.cancelRequest(item.activeLoan.id);
      toast('Request cancelled.');
      reload();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !item) return <Loading label="Loading item…" />;
  if (error) return <ErrorState error={error} onRetry={error.status === 404 ? null : reload} />;
  if (!item) return null;

  const loan = item.activeLoan;

  return (
    <>
      <nav aria-label="Breadcrumb" className="crumbs">
        <ol>
          <li><Link to="/">Catalogue</Link></li>
          <li aria-current="page">{item.name}</li>
        </ol>
      </nav>

      <div className="detail">
        <article className={`detail__tag tag-card tag-card--${item.status} tag-card--big`}>
          <div className="tag-card__top">
            <span className="tag-card__glyph" aria-hidden="true">{CATEGORY_GLYPH[item.category]}</span>
            <span className="tag-card__asset">{item.assetTag}</span>
          </div>
          <h1 className="detail__title">{item.name}</h1>
          <p className="detail__desc">{item.description || 'No description yet.'}</p>
          <div className="tag-card__perf" aria-hidden="true" />
          <dl className="specs">
            <div><dt>Category</dt><dd>{item.category}</dd></div>
            <div><dt>Location</dt><dd>{item.location}</dd></div>
            <div><dt>Condition</dt><dd>{item.condition}</dd></div>
            <div><dt>Status</dt><dd><StatusStamp status={item.status} size="lg" /></dd></div>
          </dl>
          {isCoordinator && (
            <Link to={`/manage/${item.id}/edit`} className="btn btn--ghost btn--sm">Edit item</Link>
          )}
        </article>

        <aside className="panel" aria-labelledby="borrow-title">
          <h2 id="borrow-title" className="panel__title">Borrow this item</h2>

          {item.status === 'available' && (
            <form onSubmit={submitRequest} noValidate className="stack">
              <Field id="purpose" label="What will you use it for?" hint="Course, project or event — helps the coordinator decide." error={fieldError} required>
                <textarea rows={4} maxLength={PURPOSE_MAX} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
              </Field>
              <p className="counter-text" aria-live="polite">{purpose.length}/{PURPOSE_MAX}</p>
              <button type="submit" className="btn btn--primary btn--block" disabled={busy} aria-busy={busy}>
                {busy ? 'Sending…' : 'Request this item'}
              </button>
              <p className="muted small">Pick-up happens at {item.location} once the coordinator issues it.</p>
            </form>
          )}

          {loan?.mine && (
            <div className="notice notice--mine">
              <p>
                {loan.status === 'requested'
                  ? <>You requested this item {formatDateTime(loan.requestedAt)}. Waiting for the coordinator.</>
                  : <>You have this item since {formatDateTime(loan.issuedAt)}. Return it to the coordinator.</>}
              </p>
              {loan.status === 'requested' && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={cancel} disabled={busy}>Cancel my request</button>
              )}
            </div>
          )}

          {loan && !loan.mine && (
            <div className="notice">
              <p>
                {loan.status === 'requested' ? 'Someone has already requested this item.' : 'This item is currently on loan.'}{' '}
                Each unit can only have one active loan.
              </p>
              {isCoordinator && loan.user && (
                <p className="small">Borrower: <strong>{loan.user.name}</strong> · “{loan.purpose}”{' '}
                  <Link to="/requests">Open requests →</Link>
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
