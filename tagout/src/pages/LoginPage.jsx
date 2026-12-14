import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Field from '../components/Field.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';

const DEMO = [
  { email: 'alex@campus.edu', label: 'Alex', role: 'student' },
  { email: 'maria@campus.edu', label: 'Maria', role: 'student' },
  { email: 'coord@campus.edu', label: 'Dana', role: 'coordinator' },
];

export default function LoginPage() {
  usePageTitle('Sign in');
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const from = location.state?.from?.pathname || '/';
  if (user) return <Navigate to={from} replace />;

  async function signIn(value) {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(value)) { setError('Enter your campus email, e.g. name@campus.edu.'); return; }
    setBusy(true);
    try {
      await login(value);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.fields?.email || err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login" id="main">
      <section className="login__poster" aria-hidden="true">
        <div className="poster-tag">
          <span className="poster-tag__hole" />
          <span className="poster-tag__id">ASSET · 0001</span>
          <span className="poster-tag__big">TAG<br />OUT</span>
          <span className="poster-tag__foot">Borrow it. Use it. Bring it back.</span>
        </div>
      </section>

      <section className="login__panel">
        <h1 className="login__title">Sign in to the kit room</h1>
        <p className="login__lead">Cameras, laptops, audio and more — reserved in a minute, issued by your coordinator.</p>

        <form noValidate onSubmit={(e) => { e.preventDefault(); signIn(email); }} className="stack">
          <Field id="email" label="Campus email" required error={error}>
            <input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@campus.edu" />
          </Field>
          <button type="submit" className="btn btn--primary btn--block" disabled={busy} aria-busy={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="demo">
          <h2 className="demo__title">Demo accounts</h2>
          <ul className="demo__list">
            {DEMO.map((d) => (
              <li key={d.email}>
                <button type="button" className="demo__btn" onClick={() => { setEmail(d.email); signIn(d.email); }} disabled={busy}>
                  <span className="demo__name">{d.label}</span>
                  <span className={`role role--${d.role}`}>{d.role}</span>
                  <span className="demo__email">{d.email}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
