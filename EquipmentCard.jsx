import { Link } from 'react-router-dom';
import StatusStamp from './StatusStamp.jsx';
import { CATEGORY_GLYPH } from '../utils/format.js';

// Карточка-«бирка инвентаря». Ссылка только на названии, но растянута на
// всю карточку через CSS (::after) — кликается вся карточка, а скринридер
// слышит одну понятную ссылку, а не весь текст карточки.
export default function EquipmentCard({ item, index = 0 }) {
  return (
    <article className={`tag-card tag-card--${item.status}`} style={{ '--i': index }}>
      <div className="tag-card__top">
        <span className="tag-card__glyph" aria-hidden="true">{CATEGORY_GLYPH[item.category] ?? '■'}</span>
        <span className="tag-card__asset">{item.assetTag}</span>
      </div>
      <h3 className="tag-card__title">
        <Link to={`/equipment/${item.id}`} className="stretched">{item.name}</Link>
      </h3>
      <p className="tag-card__meta">
        <span>{item.category}</span>
        <span aria-hidden="true">·</span>
        <span>{item.location}</span>
      </p>
      <div className="tag-card__perf" aria-hidden="true" />
      <div className="tag-card__bottom">
        <span className="tag-card__cond">Condition: <strong>{item.condition}</strong></span>
        <StatusStamp status={item.status} />
      </div>
    </article>
  );
}
