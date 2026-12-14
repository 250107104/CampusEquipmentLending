/* Страница входа */
(function () {
  const { $, $$, setFieldError } = UI;
  const next = UI.param('next') || 'catalogue.html';
  // Защита от перехода на чужой сайт через ?next=
  const safeNext = /^[\w-]+\.html(\?.*)?$/.test(next) ? next : 'catalogue.html';

  if (API.currentUser()) { location.replace(safeNext); return; }

  const email = $('#email');
  const btn = $('#login-btn');

  async function signIn(value) {
    setFieldError(email, null);
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setFieldError(email, 'Enter your campus email, e.g. name@campus.edu.');
      email.focus();
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Signing in…';
    try {
      await API.login(value);
      location.href = safeNext;
    } catch (err) {
      setFieldError(email, err.fields?.email || err.message);
      email.focus();
      btn.disabled = false;
      btn.textContent = 'Sign in';
    }
  }

  $('#login-form').addEventListener('submit', (e) => { e.preventDefault(); signIn(email.value.trim()); });
  $$('.demo__btn').forEach((b) => b.addEventListener('click', () => {
    email.value = b.dataset.email;
    signIn(b.dataset.email);
  }));
})();
