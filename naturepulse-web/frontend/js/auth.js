/* NaturePulse — login & registration */

function showAlert(msg, ok = false) {
  const el = document.getElementById('alert');
  el.className = 'alert ' + (ok ? 'ok' : 'error');
  el.textContent = msg;
  el.classList.remove('hidden');
}

if (Store.token && /login|register/.test(location.pathname)) {
  location.replace('dashboard.html');
}

const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('submitBtn');
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    if (!email || !password) return showAlert('Please enter your email and password.');
    btn.disabled = true; btn.textContent = 'Signing in…';
    try {
      const data = await API.login(email, password);
      Store.token = data.token;
      Store.user = data.user;
      location.href = 'dashboard.html';
    } catch (err) {
      showAlert(err.message);
      btn.disabled = false; btn.textContent = 'Sign in';
    }
  });
}

const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('submitBtn');
    const payload = {
      name: document.getElementById('name').value.trim(),
      email: document.getElementById('email').value.trim(),
      password: document.getElementById('password').value,
    };
    if (payload.name.length < 2) return showAlert('Please enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(payload.email)) return showAlert('Please enter a valid email address.');
    if (payload.password.length < 6) return showAlert('Password must be at least 6 characters.');
    btn.disabled = true; btn.textContent = 'Creating…';
    try {
      const data = await API.register(payload);
      Store.token = data.token;
      Store.user = data.user;
      location.href = 'dashboard.html';
    } catch (err) {
      showAlert(err.message);
      btn.disabled = false; btn.textContent = 'Create account';
    }
  });
}
