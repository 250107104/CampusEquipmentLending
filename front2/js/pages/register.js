(function () {
 const { $, setFieldError } = UI;
 const form = $('#register-form'), btn = $('#login-btn'), error = $('#auth-error');
 form.addEventListener('submit', async e => {
   e.preventDefault(); error.hidden=true;
   const name=$('#fullName'), email=$('#email'), password=$('#password');
   [name,email,password].forEach(x=>setFieldError(x,null));
   if (!name.value.trim()) { setFieldError(name,'Enter your full name.'); return; }
   if (!email.value.trim() || !email.validity.valid) { setFieldError(email,'Enter a valid email.'); return; }
   if (password.value.length<8 || password.value.length>128) { setFieldError(password,'Use 8–128 characters.'); return; }
   btn.disabled=true; btn.textContent='Creating account…';
   try { await API.register(email.value.trim(),name.value.trim(),password.value); await API.login(email.value.trim(),password.value); location.href='catalogue.html'; }
   catch(err) { error.textContent=err.message; error.hidden=false; btn.disabled=false; btn.textContent='Create account'; }
 });
})();
