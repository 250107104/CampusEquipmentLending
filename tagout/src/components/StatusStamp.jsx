import { STATUS_LABEL } from '../utils/format.js';

// Статус в виде «штампа» на бирке. Цвет — не единственный признак:
// всегда есть текст, поэтому статус понятен и при дальтонизме.
export default function StatusStamp({ status, size = 'md' }) {
  return (
    <span className={`stamp stamp--${status} stamp--${size}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
