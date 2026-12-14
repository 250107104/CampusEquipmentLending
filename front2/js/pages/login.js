(async function () {
  const { $, setFieldError } = UI;
  const next = UI.param('next') || 'catalogue.html';
  const safeNext = /^(catalogue|equipment|equipment-form|manage|my-loans|requests|profile)\.html(\?.*)?$/.test(next) ? next : 'catalogue.html';
  const email = $('#email'), password = $('#password'), btn = $('#login-btn'), error = $('#auth-error');
  function show(message) { error.textContent = message; error.hidden = !message; }
  try { if (await API.restoreSession()) { location.replace(safeNext); return; } } catch (err) { show(err.message); }
  $('#login-form').addEventListener('submit', async e => {
    e.preventDefault(); show(''); setFieldError(email,null); setFieldError(password,null);
    if (!email.validity.valid || !email.value.trim()) { setFieldError(email,'Enter a valid email.'); email.focus(); return; }
    if (!password.value) { setFieldError(password,'Enter your password.'); password.focus(); return; }
    btn.disabled=true; btn.textContent='Signing in…';
    try { if (!await API.login(email.value.trim(),password.value)) throw new Error('Could not verify your session.'); location.href=safeNext; }
    catch(err) { show(err.message); btn.disabled=false; btn.textContent='Sign in'; }
  });
})();
