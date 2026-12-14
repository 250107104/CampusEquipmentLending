// Общие UI-состояния: загрузка, пусто, ошибка.

export function Skeleton({ count = 6 }) {
  return (
    <div className="grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <div key={i} className="skeleton" />)}
    </div>
  );
}

export function Loading({ label = 'Loading…' }) {
  return (
    <p className="loading" role="status">
      <span className="spinner" aria-hidden="true" /> {label}
    </p>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty">
      <div className="empty__art" aria-hidden="true">
        <span>¯\_(ツ)_/¯</span>
      </div>
      <h2 className="empty__title">{title}</h2>
      {children && <p className="empty__text">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="alert alert--error" role="alert">
      <strong>Something went wrong.</strong> {error?.message}
      {onRetry && (
        <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>Try again</button>
      )}
    </div>
  );
}
