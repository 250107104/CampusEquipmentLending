import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ThemeToggle from './ThemeToggle.jsx';

export default function Layout() {
  const { user, isCoordinator, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const firstRender = useRef(true);

  // В SPA страница не перезагружается, поэтому после перехода переносим
  // фокус в <main> — иначе пользователь клавиатуры/скринридера «теряется».
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    mainRef.current?.focus();
  }, [pathname]);

  const links = [
    { to: '/', label: 'Catalogue', icon: '▦', end: true },
    { to: '/my-loans', label: 'My loans', icon: '⇄' },
    ...(isCoordinator ? [
      { to: '/requests', label: 'Requests', icon: '✓' },
      { to: '/manage', label: 'Inventory', icon: '✎' },
    ] : []),
  ];

  return (
    <div className="app">
      <a href="#main" className="skip-link">Skip to content</a>

      <header className="topbar">
        <NavLink to="/" className="brand" aria-label="TAGOUT home">
          <span className="brand__mark" aria-hidden="true">◢</span>
          <span className="brand__word">TAG<b>OUT</b></span>
        </NavLink>

        <nav className="nav" aria-label="Main">
          <ul>
            {links.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} end={l.end} className="nav__link">
                  <span className="nav__icon" aria-hidden="true">{l.icon}</span>
                  <span className="nav__text">{l.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="topbar__user">
          <ThemeToggle />
          <span className="user-chip" title={user.email}>
            <span className="user-chip__avatar" aria-hidden="true">{user.name.split(' ').map((p) => p[0]).join('')}</span>
            <span className="user-chip__text">
              <span className="user-chip__name">{user.name}</span>
              <span className={`role role--${user.role}`}>{user.role}</span>
            </span>
          </span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => { logout(); navigate('/login'); }}>
            Sign out
          </button>
        </div>
      </header>

      <main id="main" ref={mainRef} tabIndex={-1} className="main">
        <Outlet />
      </main>

      <footer className="footer">
        <span>TAGOUT · Campus Equipment Lending</span>
        <span>One unit · one active loan · coordinator approves</span>
      </footer>
    </div>
  );
}
