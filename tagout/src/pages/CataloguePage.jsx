import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, CATEGORIES } from '../api';
import { useAsync } from '../hooks/useAsync.js';
import { useDebounced } from '../hooks/useDebounced.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import EquipmentCard from '../components/EquipmentCard.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/States.jsx';

const STATUS_FILTERS = [
  { value: 'all', label: 'Any status' },
  { value: 'available', label: 'Available now' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'on_loan', label: 'On loan' },
];

export default function CataloguePage() {
  usePageTitle('Catalogue');
  // Фильтры живут в URL (?q=...&category=...) — ссылкой можно поделиться,
  // а кнопка «Назад» возвращает прежний поиск.
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || 'all';
  const status = params.get('status') || 'all';

  const [text, setText] = useState(q);
  const debounced = useDebounced(text, 300);

  function setParam(key, value) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (!value || value === 'all') next.delete(key); else next.set(key, value);
      return next;
    }, { replace: true });
  }

  useEffect(() => { if (debounced !== q) setParam('q', debounced); /* eslint-disable-next-line */ }, [debounced]);

  const stats = useAsync(() => api.getStats(), []);
  const list = useAsync(() => api.listEquipment({ q, category, status }), [q, category, status]);
  const hasFilters = q || category !== 'all' || status !== 'all';

  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">Campus kit room</p>
          <h1 className="hero__title">Find the gear.<br /><span className="hl">Tag it out.</span></h1>
        </div>
        <dl className="counters" aria-label="Inventory summary">
          <div className="counter counter--ok"><dt>Available</dt><dd>{stats.data?.available ?? '–'}</dd></div>
          <div className="counter counter--warn"><dt>Reserved</dt><dd>{stats.data?.reserved ?? '–'}</dd></div>
          <div className="counter counter--busy"><dt>On loan</dt><dd>{stats.data?.on_loan ?? '–'}</dd></div>
        </dl>
      </section>

      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="search">
          <label htmlFor="search" className="sr-only">Search equipment</label>
          <span className="search__icon" aria-hidden="true">⌕</span>
          <input id="search" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name, asset tag or location…" />
        </div>

        <label htmlFor="status" className="sr-only">Availability</label>
        <select id="status" value={status} onChange={(e) => setParam('status', e.target.value)} className="select">
          {STATUS_FILTERS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>

        <fieldset className="chips">
          <legend className="sr-only">Category</legend>
          {['all', ...CATEGORIES].map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setParam('category', c)}>
              {c === 'all' ? 'All' : c}
            </button>
          ))}
        </fieldset>
      </form>

      <p className="results-count" role="status" aria-live="polite">
        {list.loading ? 'Searching…' : list.data ? `${list.data.length} item${list.data.length === 1 ? '' : 's'}` : ''}
      </p>

      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Skeleton />}
      {list.data && list.data.length === 0 && (
        <EmptyState
          title="Nothing matches"
          action={hasFilters && (
            <button type="button" className="btn btn--ghost" onClick={() => { setText(''); setParams({}, { replace: true }); }}>
              Clear filters
            </button>
          )}
        >
          Try a different search or category.
        </EmptyState>
      )}
      {list.data && list.data.length > 0 && (
        <ul className="grid" aria-busy={list.loading}>
          {list.data.map((item, i) => <li key={item.id}><EquipmentCard item={item} index={i} /></li>)}
        </ul>
      )}
    </>
  );
}
