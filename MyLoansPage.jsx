import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAsync } from '../hooks/useAsync.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useToast } from '../components/Toast.jsx';
import LoanTrack from '../components/LoanTrack.jsx';
import StatusStamp from '../components/StatusStamp.jsx';
import { EmptyState, ErrorState, Loading } from '../components/States.jsx';
import { timeAgo } from '../utils/format.js';

const TABS = [
  { key: 'active', label: 'Active', match: (l) => l.status === 'requested' || l.status === 'issued' },
  { key: 'history', label: 'History', match: (l) => !['requested', 'issued'].includes(l.status) },
];

export default function MyLoansPage() {
  usePageTitle('My loans');
  const toast = useToast();
  const [tab, setTab] = useState('active');
  const { data, error, loading, reload } = useAsync(() => api.listMyLoans(), []);

  async function cancel(id) {
    try { await api.cancelRequest(id); toast('Request cancelled.'); reload(); }
    catch (err) { toast(err.message, 'error'); }
  }

  const current = TABS.find((t) => t.key === tab);
  const loans = (data || []).filter(current.match);

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">Personal</p>
          <h1>My loans</h1>
        </div>
        <div className="segmented" role="group" aria-label="Show loans">
          {TABS.map((t) => (
            <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
              {t.label} <span className="segmented__count">{(data || []).filter(t.match).length}</span>
            </button>
          ))}
        </div>
      </header>

      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data && <Loading label="Loading your loans…" />}
      {data && loans.length === 0 && (
        <EmptyState
          title={tab === 'active' ? 'No active loans' : 'No history yet'}
          action={<Link to="/" className="btn btn--primary">Browse the catalogue</Link>}
        >
          {tab === 'active' ? 'Request an item from the catalogue and it will show up here.' : 'Returned, rejected and cancelled loans will appear here.'}
        </EmptyState>
      )}

      <ul className="loan-list">
        {loans.map((loan) => (
          <li key={loan.id} className="loan">
            <div className="loan__head">
              <div>
                <span className="loan__asset">{loan.equipment?.assetTag}</span>
                <h2 className="loan__title">
                  {loan.equipment ? <Link to={`/equipment/${loan.equipment.id}`}>{loan.equipment.name}</Link> : 'Deleted item'}
                </h2>
                <p className="muted small">Requested {timeAgo(loan.requestedAt)} · “{loan.purpose}”</p>
              </div>
              <StatusStamp status={loan.status} />
            </div>
            <LoanTrack loan={loan} />
            {loan.note && <p className="loan__note"><strong>Coordinator:</strong> {loan.note}</p>}
            {loan.status === 'requested' && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => cancel(loan.id)}>Cancel request</button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
