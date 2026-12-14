import { useEffect, useState } from 'react';

// Светлая/тёмная тема. По умолчанию — как в системе, выбор запоминается.
function initialTheme() {
  try {
    const saved = localStorage.getItem('tagout.theme');
    if (saved) return saved;
  } catch { /* ignore */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#14130f' : '#f3eee4');
    try { localStorage.setItem('tagout.theme', theme); } catch { /* ignore */ }
  }, [theme]);

  const dark = theme === 'dark';
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-pressed={dark}
      aria-label="Dark mode"
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <span aria-hidden="true">{dark ? '☾' : '☀'}</span>
    </button>
  );
}
