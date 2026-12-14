import { formatDateTime } from '../utils/format.js';

// Путь выдачи в виде шагов: Requested → Issued → Returned.
// Это <ol> с aria-current="step", поэтому прогресс понятен и без картинки.
export default function LoanTrack({ loan }) {
  let steps;
  if (loan.status === 'rejected' || loan.status === 'cancelled') {
    steps = [
      { key: 'requested', label: 'Requested', at: loan.requestedAt, done: true },
      { key: loan.status, label: loan.status === 'rejected' ? 'Rejected' : 'Cancelled', at: null, done: true, end: true },
    ];
  } else {
    steps = [
      { key: 'requested', label: 'Requested', at: loan.requestedAt, done: true },
      { key: 'issued', label: 'Issued', at: loan.issuedAt, done: !!loan.issuedAt },
      { key: 'returned', label: 'Returned', at: loan.returnedAt, done: !!loan.returnedAt },
    ];
  }
  const currentIndex = steps.reduce((acc, s, i) => (s.done ? i : acc), 0);

  return (
    <ol className={`track track--${loan.status}`}>
      {steps.map((s, i) => (
        <li
          key={s.key}
          className={`track__step${s.done ? ' is-done' : ''}${s.end ? ' is-end' : ''}`}
          aria-current={i === currentIndex ? 'step' : undefined}
        >
          <span className="track__dot" aria-hidden="true" />
          <span className="track__label">{s.label}</span>
          <span className="track__time">{s.at ? formatDateTime(s.at) : s.done ? '' : 'Not yet'}</span>
        </li>
      ))}
    </ol>
  );
}
