import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { useAsync } from '../../hooks/useAsync.js';
import { usePageTitle } from '../../hooks/usePageTitle.js';
import { useToast } from '../../components/Toast.jsx';
import ActionDialog from '../../components/ActionDialog.jsx';
import StatusStamp from '../../components/StatusStamp.jsx';
import { EmptyState, ErrorState, Loading } from '../../components/States.jsx';
import { formatDateTime, timeAgo } from '../../utils/format.js';

const TABS = [
  { key: 'requested', label: 'Pending' },
  { key: 'issued', label: 'On loan' },
  { key: 'all', label: 'All' },
];

export default function RequestsPage() {
  usePageTitle('Requests');
  const toast = useToast();
  const [tab, setTab] = useState('requested');
  const [dialog, setDialog] = useState(null); // { type: 'reject' | 'return', loan }
  const all = useAsync(() => api.listLoans(), []);

  const count = (s) => (all.data || []).filter((l) => s === 'all' || l.status === s).length;
  const rows = (all.data || []).filter((l) => tab === 'all' || l.status === tab);

  async function issue(loan) {
    try {
      await api.approveLoan(loan.id);
      toast(`${loan.equipment.assetTag} issued to ${loan.user.name}.`);
      all.reload();
    } catch (err) { toast(err.message, 'error'); all.reload(); }
  }

  async function confirmDialog(note) {
    const { type, loan } = dialog;
    try {
      if (type === 'reject') { await api.rejectLoan(loan.id, note); toast('Request rejected.'); }
      else { await api.returnLoan(loan.id, note); toast(`${loan.equipment.assetTag} is back on the shelf.`); }
      setDialog(null);
      all.reload();
    } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">Coordinator</p>
          <h1>Loan requests</h1>
        </div>
        <div className="segmented" role="group" aria-label="Filter requests">
          {TABS.map((t) => (
            <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
              {t.label} <span className="segmented__count">{count(t.key)}</span>
            </button>
          ))}
        </div>
      </header>

      {all.error && <ErrorState error={all.error} onRetry={all.reload} />}
      {all.loading && !all.data && <Loading label="Loading requests…" />}
      {all.data && rows.length === 0 && (
        <EmptyState title={tab === 'requested' ? 'Inbox zero' : 'Nothing here'}>
          {tab === 'requested' ? 'No requests are waiting for approval.' : 'No loans match this filter.'}
        </EmptyState>
      )}

      {rows.length > 0 && (
        <div className="table-wrap">
          <table className="table table--stack">
            <caption className="sr-only">Loan requests, {TABS.find((t) => t.key === tab).label}</caption>
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Borrower</th>
                <th scope="col">Purpose</th>
                <th scope="col">Requested</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((loan) => (
                <tr key={loan.id}>
                  <td data-label="Item">
                    <div>
                      <span className="mono small">{loan.equipment?.assetTag}</span><br />
                      {loan.equipment ? <Link to={`/equipment/${loan.equipment.id}`}>{loan.equipment.name}</Link> : 'Deleted item'}
                    </div>
                  </td>
                  <td data-label="Borrower"><div>{loan.user?.name}<br /><span className="muted small">{loan.user?.email}</span></div></td>
                  <td data-label="Purpose" className="purpose">{loan.purpose}</td>
                  <td data-label="Requested"><time dateTime={loan.requestedAt} title={formatDateTime(loan.requestedAt)}>{timeAgo(loan.requestedAt)}</time></td>
                  <td data-label="Status"><StatusStamp status={loan.status} size="sm" /></td>
                  <td className="actions">
                    {loan.status === 'requested' && (
                      <>
                        <button type="button" className="btn btn--ok btn--sm" onClick={() => issue(loan)}
                          aria-label={`Issue ${loan.equipment?.name} to ${loan.user?.name}`}>Issue</button>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setDialog({ type: 'reject', loan })}
                          aria-label={`Reject request from ${loan.user?.name}`}>Reject</button>
                      </>
                    )}
                    {loan.status === 'issued' && (
                      <button type="button" className="btn btn--primary btn--sm" onClick={() => setDialog({ type: 'return', loan })}
                        aria-label={`Mark ${loan.equipment?.name} as returned`}>Mark returned</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ActionDialog
        open={!!dialog}
        title={dialog?.type === 'reject' ? 'Reject this request?' : 'Confirm return'}
        description={dialog && (dialog.type === 'reject'
          ? `${dialog.loan.user?.name} asked for ${dialog.loan.equipment?.name}. They will see your reason.`
          : `${dialog.loan.equipment?.name} (${dialog.loan.equipment?.assetTag}) from ${dialog.loan.user?.name} becomes available again.`)}
        confirmLabel={dialog?.type === 'reject' ? 'Reject request' : 'Mark returned'}
        tone={dialog?.type === 'reject' ? 'danger' : 'primary'}
        noteLabel={dialog?.type === 'reject' ? 'Reason (optional)' : 'Condition note (optional)'}
        notePlaceholder={dialog?.type === 'reject' ? 'e.g. Reserved for exams this week' : 'e.g. Lens cap missing'}
        onConfirm={confirmDialog}
        onClose={() => setDialog(null)}
      />
    </>
  );
}
