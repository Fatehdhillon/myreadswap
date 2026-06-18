// ReadSwap — Dashboard (wired to Supabase)
document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireAuth();
  if (!user) return;

  const profile = await getProfile(user.id);
  if (!profile) { window.location.href = 'login.html'; return; }

  // Personalize header
  const communityName = profile.communities?.name || 'Your circle';
  const firstName = profile.full_name?.split(' ')[0] || 'there';
  const initials  = profile.full_name?.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase() || '??';

  document.querySelectorAll('.eyebrow').forEach(el => el.textContent = communityName);
  document.querySelector('.welcome-banner h1').textContent = `Good morning, ${firstName} 👋`;
  document.querySelectorAll('.avatar').forEach(el => { el.textContent = initials; el.title = profile.full_name; });

  // Stars
  document.querySelectorAll('.stars-big').forEach(el => {
    el.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" width="28" height="28"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 7-6.3-3.8L5.7 21l1.7-7L2 9.2l7.1-.6L12 2z"/></svg>${profile.stars_balance || 0}`;
  });

  // Stats
  const { count: bookCount } = await sb.from('books')
    .select('*', { count: 'exact', head: true })
    .eq('owner_id', user.id).eq('status', 'available');

  const { count: pendingCount } = await sb.from('swap_requests')
    .select('*', { count: 'exact', head: true })
    .or(`requester_id.eq.${user.id},book_id.in.(select id from books where owner_id='${user.id}')`)
    .eq('status', 'pending');

  const { count: doneCount } = await sb.from('swap_requests')
    .select('*', { count: 'exact', head: true })
    .or(`requester_id.eq.${user.id}`)
    .eq('status', 'completed');

  const { count: memberCount } = await sb.from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('community_id', profile.community_id);

  const statNums = document.querySelectorAll('.stat-num');
  if (statNums[0]) statNums[0].textContent = bookCount || 0;
  if (statNums[1]) statNums[1].textContent = pendingCount || 0;
  if (statNums[2]) statNums[2].textContent = doneCount || 0;
  if (statNums[3]) statNums[3].textContent = memberCount || 0;

  // Recent community books
  const { data: recentBooks } = await sb.from('books')
    .select('*, profiles(full_name, block_section)')
    .eq('community_id', profile.community_id)
    .eq('listing_type', 'have')
    .eq('status', 'available')
    .neq('owner_id', user.id)
    .order('created_at', { ascending: false })
    .limit(4);

  if (recentBooks?.length) {
    const grid = document.querySelector('.book-grid');
    grid.innerHTML = recentBooks.map(b => `
      <div class="book-card">
        <div class="book-card-cover ${coverColour(b.title)}">
          ${b.photo_url
            ? `<img src="${b.photo_url}" alt="${b.title}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.9;">`
            : `<span>${b.title}</span>`}
        </div>
        <div class="book-card-info">
          <h4>${b.title}</h4>
          <p class="book-card-author">${b.author || ''}</p>
          <div class="book-card-meta">
            <span class="tag ${conditionClass(b.condition)}">${conditionLabel(b.condition)}</span>
            <span class="book-card-community">${b.profiles?.block_section || ''}</span>
          </div>
        </div>
        <a href="browse.html" class="btn btn-sky btn-sm">Request swap</a>
      </div>`).join('');
  }

  // Recent reviews
  const { data: reviews } = await sb.from('book_reviews')
    .select('*, profiles(full_name, block_section)')
    .eq('community_id', profile.community_id)
    .order('created_at', { ascending: false })
    .limit(2);

  if (reviews?.length) {
    const feed = document.querySelector('.club-feed');
    feed.innerHTML = reviews.map(r => {
      const initials = r.profiles?.full_name?.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase() || '?';
      const stars = '★'.repeat(r.rating) + '<span style="color:#ddd">★</span>'.repeat(5 - r.rating);
      return `
        <div class="club-post">
          <div class="avatar">${initials}</div>
          <div class="club-post-body">
            <div class="club-post-header">
              <strong>${r.profiles?.full_name || 'A parent'}</strong>
              <span class="text-xs text-soft">${r.profiles?.block_section || ''}</span>
            </div>
            <p class="club-post-book">📗 <em>${r.book_title}</em></p>
            <div class="club-post-rating"><span class="star-filled">${stars}</span></div>
            ${r.review_text ? `<p class="club-post-review">"${r.review_text}"</p>` : ''}
            <div class="club-post-reactions">
              <button class="reaction-btn">❤️ 0</button>
              <button class="reaction-btn reaction-add">+ React</button>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  // My shelf sidebar
  const { data: myBooks } = await sb.from('books')
    .select('*')
    .eq('owner_id', user.id)
    .eq('listing_type', 'have')
    .neq('status', 'removed')
    .order('created_at', { ascending: false })
    .limit(3);

  if (myBooks?.length) {
    const shelfList = document.querySelector('.my-shelf-list');
    shelfList.innerHTML = myBooks.map(b => `
      <div class="shelf-item">
        <div class="shelf-dot ${coverColour(b.title)}"></div>
        <div><strong>${b.title}</strong></div>
        <span class="shelf-status ${b.status === 'pending' ? 'shelf-status-pending' : 'shelf-status-available'}">
          ${b.status === 'pending' ? 'Swap req.' : 'Listed'}
        </span>
      </div>`).join('');
  }

  // Logout
  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    await sb.auth.signOut();
    window.location.href = 'index.html';
  });
});
