import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle.js';

export default function NotFoundPage() {
  usePageTitle('Not found');
  return (
    <div className="notfound">
      <p className="notfound__code" aria-hidden="true">404</p>
      <h1>This shelf is empty</h1>
      <p className="muted">The page you are looking for was moved or never existed.</p>
      <Link to="/" className="btn btn--primary">Back to catalogue</Link>
    </div>
  );
}
