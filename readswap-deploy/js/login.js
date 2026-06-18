// ReadSwap — Login (wired to Supabase)
document.addEventListener('DOMContentLoaded', async () => {
  await redirectIfLoggedIn();

  const panels = document.querySelectorAll('[data-panel]');
  function showPanel(name) {
    panels.forEach(p => p.hidden = p.dataset.panel !== name);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Password toggles
  document.querySelectorAll('.password-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.toggleFor);
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.textContent = showing ? '👁' : '🙈';
    });
  });

  // ── Login ─────────────────────────────────────────────────────
  const loginForm = document.getElementById('loginForm');
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError('loginError');
    hideError('unverifiedNotice');

    const email    = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const btn      = loginForm.querySelector('button[type=submit]');
    setLoading(btn, true, 'Logging in…');

    const { error } = await sb.auth.signInWithPassword({ email, password });
    setLoading(btn, false);

    if (error) {
      if (error.message.toLowerCase().includes('email') &&
          error.message.toLowerCase().includes('confirm')) {
        document.getElementById('unverifiedNotice').hidden = false;
      } else {
        showError('loginError', 'That email and password don\'t match. Try again or reset your password.');
      }
      return;
    }

    window.location.href = 'dashboard.html';
  });

  // Resend verification
  document.getElementById('resendVerifyBtn')?.addEventListener('click', async () => {
    const email = document.getElementById('loginEmail').value.trim();
    if (email) await sb.auth.resend({ type: 'signup', email });
    document.getElementById('resendVerifyBtn').textContent = 'Sent!';
    setTimeout(() => { document.getElementById('resendVerifyBtn').textContent = 'resend it'; }, 2500);
  });

  // ── Forgot password ───────────────────────────────────────────
  document.getElementById('forgotPasswordLink').addEventListener('click', () => showPanel('forgot'));
  document.getElementById('backToLoginBtn').addEventListener('click', () => showPanel('login'));

  document.getElementById('forgotForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgotEmail').value.trim();
    const btn   = e.target.querySelector('button[type=submit]');
    setLoading(btn, true, 'Sending…');
    await sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login.html`
    });
    setLoading(btn, false);
    document.getElementById('sentToEmail').textContent = email;
    showPanel('check-email');
  });

  document.getElementById('resendResetBtn')?.addEventListener('click', async () => {
    const email = document.getElementById('forgotEmail').value.trim();
    if (email) await sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login.html`
    });
    document.getElementById('resendResetBtn').textContent = 'Sent again!';
    setTimeout(() => { document.getElementById('resendResetBtn').textContent = 'send it again'; }, 2500);
  });

  document.getElementById('simulateClickEmailBtn')?.addEventListener('click', () => showPanel('new-password'));

  // ── Set new password (arrives via email link with #type=recovery) ──
  document.getElementById('newPasswordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const newPw  = document.getElementById('newPassword').value;
    const confPw = document.getElementById('confirmPassword').value;
    if (newPw !== confPw) { document.getElementById('passwordMatchError').hidden = false; return; }
    document.getElementById('passwordMatchError').hidden = true;
    const btn = e.target.querySelector('button[type=submit]');
    setLoading(btn, true, 'Updating…');
    const { error } = await sb.auth.updateUser({ password: newPw });
    setLoading(btn, false);
    if (error) { showToast(error.message, 'error'); return; }
    showPanel('reset-success');
  });

  document.getElementById('goToLoginBtn').addEventListener('click', () => {
    loginForm.reset();
    showPanel('login');
  });

  // Handle recovery token in URL hash
  sb.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') showPanel('new-password');
  });
});
