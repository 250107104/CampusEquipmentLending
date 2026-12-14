const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export const formatDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : '—');
export const formatDateTime = (iso) => (iso ? `${dateFmt.format(new Date(iso))}, ${timeFmt.format(new Date(iso))}` : '—');

export function timeAgo(iso) {
  if (!iso) return '';
  const sec = (new Date(iso).getTime() - Date.now()) / 1000;
  const units = [['year', 31557600], ['month', 2629800], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [unit, size] of units) {
    if (Math.abs(sec) >= size) return rtf.format(Math.round(sec / size), unit);
  }
  return 'just now';
}

export const STATUS_LABEL = {
  available: 'Available',
  reserved: 'Reserved',
  on_loan: 'On loan',
  requested: 'Pending',
  issued: 'Issued',
  returned: 'Returned',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};

export const CATEGORY_GLYPH = {
  Camera: '◉', Laptop: '▭', Audio: '♪', Lighting: '✺', VR: '◎', Projector: '▶', Tripod: '⟁',
};
