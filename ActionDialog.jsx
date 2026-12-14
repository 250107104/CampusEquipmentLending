import { useEffect, useId, useRef, useState } from 'react';

// Модальное окно на нативном <dialog>: браузер сам держит фокус внутри,
// закрывает по Esc и возвращает фокус на кнопку, которая его открыла.
export default function ActionDialog({
  open, title, description, confirmLabel = 'Confirm', tone = 'primary',
  noteLabel, notePlaceholder, onConfirm, onClose,
}) {
  const ref = useRef(null);
  const titleId = useId();
  const descId = useId();
  const noteId = useId();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) { setNote(''); dialog.showModal(); }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try { await onConfirm(note); } finally { setBusy(false); }
  }

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <form className="dialog__body" onSubmit={handleSubmit}>
        <h2 id={titleId} className="dialog__title">{title}</h2>
        {description && <p id={descId} className="dialog__text">{description}</p>}
        {noteLabel && (
          <div className="field">
            <label htmlFor={noteId} className="field__label">{noteLabel}</label>
            <textarea id={noteId} rows={3} value={note} placeholder={notePlaceholder} onChange={(e) => setNote(e.target.value)} />
          </div>
        )}
        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className={`btn btn--${tone}`} disabled={busy} aria-busy={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
