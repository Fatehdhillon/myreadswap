// ReadSwap — Signup (wired to Supabase)
document.addEventListener('DOMContentLoaded', async () => {
  await redirectIfLoggedIn();

  const panels = document.querySelectorAll('[data-step-panel]');
  const trackerItems = document.querySelectorAll('.step-tracker-item');
  let verifiedCommunity = null;
  let verifiedCommunityId = null;

  function showStep(step) {
    panels.forEach(p => p.hidden = p.dataset.stepPanel !== String(step));
    const isDone = step === 'verify' || step === 'success';
    trackerItems.forEach(item => {
      const n = Number(item.dataset.step);
      item.classList.remove('active','done');
      if (isDone) item.classList.add('done');
      else if (n < step) item.classList.add('done');
      else if (n === step) item.classList.add('active');
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ── Step 1: invite code ──────────────────────────────────────
  const codeForm = document.getElementById('codeForm');
  const codeError = document.getElementById('codeError');
  const communityPreview = document.getElementById('communityPreview');
  const verifyBtn = document.getElementById('verifyCodeBtn');

  codeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('inviteCode').value.trim();
    setLoading(verifyBtn, true, 'Checking…');
    codeError.hidden = true;

    const { data, error } = await sb.rpc('verify_invite_code', { p_code: code });

    setLoading(verifyBtn, false);
    if (error || !data || data.length === 0) {
      codeError.textContent = "We couldn't find that code. Double-check with your school or society admin.";
      codeError.hidden = false;
      document.getElementById('inviteCode').classList.add('field-error');
      return;
    }

    verifiedCommunity = data[0];
    verifiedCommunityId = data[0].community_id;
    document.getElementById('communityName').textContent = data[0].community_name;
    document.getElementById('communityMeta').textContent =
      (data[0].uses_left < 200 ? `${data[0].uses_left} spots left` : 'Spots available');
    communityPreview.hidden = false;

    verifyBtn.textContent = 'Looks good — continuing…';
    verifyBtn.disabled = true;
    setTimeout(() => showStep(2), 700);
  });

  // ── Back buttons ─────────────────────────────────────────────
  document.querySelectorAll('[data-back-to]').forEach(btn => {
    btn.addEventListener('click', () => showStep(Number(btn.dataset.backTo)));
  });

  // ── Step 2: parent details ───────────────────────────────────
  document.getElementById('detailsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!e.target.checkValidity()) { e.target.reportValidity(); return; }
    showStep(3);
  });

  // ── Step 3: child + create account ──────────────────────────
  let childCount = 1;
  document.getElementById('addChildBtn').addEventListener('click', () => {
    childCount++;
    const row = document.createElement('div');
    row.className = 'child-row';
    row.innerHTML = `
      <div class="field">
        <label for="childName${childCount}">Child's first name</label>
        <input type="text" id="childName${childCount}" name="childName${childCount}" required>
      </div>
      <div class="field">
        <label for="childGrade${childCount}">Grade / class</label>
        <input type="text" id="childGrade${childCount}" name="childGrade${childCount}" placeholder="e.g. Grade 4" required>
      </div>`;
    document.getElementById('childRows').appendChild(row);
  });

  document.getElementById('childForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!e.target.checkValidity()) { e.target.reportValidity(); return; }

    const submitBtn = e.target.querySelector('button[type=submit]');
    setLoading(submitBtn, true, 'Creating your account…');

    const email    = document.getElementById('parentEmail').value.trim();
    const password = document.getElementById('parentPassword').value;
    const name     = document.getElementById('parentName').value.trim();
    const block    = document.getElementById('blockSection').value.trim();
    const phone    = document.getElementById('parentPhone').value.trim();

    // 1. Create auth user
    const { data: authData, error: authError } = await sb.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: `${window.location.origin}/login.html`
      }
    });

    if (authError) {
      setLoading(submitBtn, false);
      showError('signupError', authError.message);
      return;
    }

    const userId = authData.user?.id;

    // 2. Update profile with community + block/section + phone
    if (userId) {
      await sb.from('profiles').update({
        community_id: verifiedCommunityId,
        block_section: block,
        phone: phone
      }).eq('id', userId);

      // 3. Insert children
      const childrenRows = [];
      for (let i = 1; i <= childCount; i++) {
        const cname = document.getElementById(`childName${i}`)?.value?.trim();
        const cgrade = document.getElementById(`childGrade${i}`)?.value?.trim();
        if (cname) childrenRows.push({ parent_id: userId, name: cname, grade: cgrade || '' });
      }
      if (childrenRows.length) await sb.from('children').insert(childrenRows);

      // 4. Increment invite code usage
      await sb.rpc('increment_invite_uses', { p_code: document.getElementById('inviteCode').value.trim() })
        .catch(() => {}); // non-critical
    }

    // 5. Show verify step
    const verifyEmail = document.getElementById('verifyEmailSentTo');
    if (verifyEmail) verifyEmail.textContent = email;
    setLoading(submitBtn, false);
    showStep('verify');
  });

  // Resend verification
  const resendBtn = document.getElementById('resendSignupVerifyBtn');
  if (resendBtn) {
    resendBtn.addEventListener('click', async () => {
      const email = document.getElementById('parentEmail')?.value?.trim();
      if (email) await sb.auth.resend({ type: 'signup', email });
      resendBtn.textContent = 'Sent!';
      setTimeout(() => { resendBtn.textContent = 'send it again'; }, 2500);
    });
  }
});
