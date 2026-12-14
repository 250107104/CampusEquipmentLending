import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { useAsync } from '../../hooks/useAsync.js';
import { usePageTitle } from '../../hooks/usePageTitle.js';
import { useToast } from '../../components/Toast.jsx';
import ActionDialog from '../../components/ActionDialog.jsx';
import StatusStamp from '../../components/StatusStamp.jsx';
import { EmptyState, ErrorState, Loading } from '../../components/States.jsx';

export default function ManageEquipmentPage() {
  usePageTitle('Inventory');
  const toast = useToast();
  const [q, setQ] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const list = useAsync(() => api.listEquipment(), []);

  const needle = q.trim().toLowerCase();
  const rows = (list.data || []).filter((e) => !needle || `${e.name} ${e.assetTag} ${e.category}`.toLowerCase().includes(needle));

  async function confirmDelete() {
    try {
      await api.deleteEquipment(toDelete.id);
      toast(`${toDelete.assetTag} removed from the catalogue.`);
      setToDelete(null);
      list.reload();
    } catch (err) {
      toast(err.message, 'error');
      setToDelete(null);
    }
  }

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">Coordinator</p>
          <h1>Inventory</h1>
        </div>
        <Link to="/manage/new" className="btn btn--primary">+ Add equipment</Link>
      </header>

      <div className="search search--compact">
        <label htmlFor="inv-search" className="sr-only">Filter inventory</label>
        <span className="search__icon" aria-hidden="true">⌕</span>
        <input id="inv-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by name, tag or category" />
      </div>

      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Loading label="Loading inventory…" />}
      {list.data && rows.length === 0 && (
        <EmptyState title="No equipment" action={<Link to="/manage/new" className="btn btn--primary">Add the first item</Link>}>
          {needle ? 'No items match your filter.' : 'The catalogue is empty.'}
        </EmptyState>
      )}

      {rows.length > 0 && (
        <div className="table-wrap">
          <table className="table table--stack">
            <caption className="sr-only">All equipment units</caption>
            <thead>
              <tr>
                <th scope="col">Asset tag</th>
                <th scope="col">Name</th>
                <th scope="col">Category</th>
                <th scope="col">Location</th>
                <th scope="col">Condition</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td data-label="Asset tag" className="mono">{e.assetTag}</td>
                  <td data-label="Name"><Link to={`/equipment/${e.id}`}>{e.name}</Link></td>
                  <td data-label="Category">{e.category}</td>
                  <td data-label="Location">{e.location}</td>
                  <td data-label="Condition">{e.condition}</td>
                  <td data-label="Status"><StatusStamp status={e.status} size="sm" /></td>
                  <td className="actions">
                    <Link to={`/manage/${e.id}/edit`} className="btn btn--ghost btn--sm" aria-label={`Edit ${e.name}`}>Edit</Link>
                    <button
                      type="button"
                      className="btn btn--danger-ghost btn--sm"
                      onClick={() => setToDelete(e)}
                      disabled={e.status !== 'available'}
                      title={e.status !== 'available' ? 'Items with an active loan cannot be deleted' : undefined}
                      aria-label={`Delete ${e.name}`}
                    >Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ActionDialog
        open={!!toDelete}
        title="Delete this item?"
        description={toDelete && `${toDelete.name} (${toDelete.assetTag}) will be removed from the catalogue. This cannot be undone.`}
        confirmLabel="Delete item"
        tone="danger"
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
