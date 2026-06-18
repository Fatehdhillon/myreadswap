// ReadSwap — Profile (wired to Supabase)
document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireAuth();
  if (!user) return;
  const profile = await getProfile(user.id);
  if (!profile) return;

  // Fill in details
  const initials = profile.full_name?.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase() || '??';
  document.querySelector('.profile-avatar').textContent = initials;
  document.querySelector('.profile-info h1').textContent = profile.full_name || '';
  document.querySelector('.profile-info .text-soft').textContent =
    `${profile.communities?.name || ''} · ${profile.block_section || ''}`;

  document.querySelector('.stars-hero').innerHTML =
    `<svg viewBox="0 0 24 24" fill="currentColor" width="32" height="32"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 7-6.3-3.8L5.7 21l1.7-7L2 9.2l7.1-.6L12 2z"/></svg>${profile.stars_balance || 0}`;

  // Stats
  const [{ count: listed }, { count: swapped }, { count: lent }, { count: reviewed }] = await Promise.all([
    sb.from('books').select('*',{count:'exact',head:true}).eq('owner_id', user.id).eq('listing_type','have'),
    sb.from('swap_requests').select('*',{count:'exact',head:true}).eq('requester_id', user.id).eq('status','completed'),
    sb.from('books').select('*',{count:'exact',head:true}).eq('owner_id', user.id).eq('swap_type','lend').eq('status','swapped'),
    sb.from('book_reviews').select('*',{count:'exact',head:true}).eq('author_id', user.id)
  ]);

  const statNums = document.querySelectorAll('.profile-stat-num');
  if (statNums[0]) statNums[0].textContent = listed || 0;
  if (statNums[1]) statNums[1].textContent = swapped || 0;
  if (statNums[2]) statNums[2].textContent = lent || 0;
  if (statNums[3]) statNums[3].textContent = reviewed || 0;

  // Children
  const { data: children } = await sb.from('children').select('*').eq('parent_id', user.id);
  const chipsEl = document.querySelector('.profile-children');
  if (chipsEl && children?.length) {
    chipsEl.innerHTML = children.map(c =>
      `<span class="child-chip">👦 ${c.name}${c.grade ? ' · ' + c.grade : ''}</span>`).join('');
  }

  // Badges
  const { data: earned } = await sb.from('parent_badges')
    .select('*, badges(slug, name, emoji)')
    .eq('parent_id', user.id);
  const { data: allBadges } = await sb.from('badges').select('*');
  const earnedSlugs = new Set(earned?.map(e => e.badges.slug));
  const badgesGrid = document.querySelector('.badges-grid');
  if (badgesGrid && allBadges) {
    badgesGrid.innerHTML = allBadges.map(b => `
      <div class="badge-tile">
        <div class="badge-circle ${earnedSlugs.has(b.slug) ? '' : 'locked'}">${b.emoji}</div>
        <span class="badge-label">${b.name}</span>
      </div>`).join('');
  }

  // Pre-fill account form
  document.getElementById('profileName').value  = profile.full_name || '';
  document.getElementById('profileEmail').value = profile.email || '';
  document.getElementById('profileBlock').value = profile.block_section || '';

  // Save changes
  document.getElementById('saveProfileBtn').addEventListener('click', async () => {
    const btn = document.getElementById('saveProfileBtn');
    setLoading(btn, true, 'Saving…');
    await sb.from('profiles').update({
      full_name: document.getElementById('profileName').value.trim(),
      block_section: document.getElementById('profileBlock').value.trim()
    }).eq('id', user.id);
    setLoading(btn, false);
    showToast('Profile updated!', 'success');
  });

  // Logout
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await sb.auth.signOut();
    window.location.href = 'index.html';
  });
});
