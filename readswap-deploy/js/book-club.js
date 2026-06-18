// ReadSwap — Book Club Wall (wired to Supabase)
let selectedStars = 0;
document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireAuth();
  if (!user) return;
  const profile = await getProfile(user.id);

  // Star picker
  document.querySelectorAll('.star-btn').forEach(btn => {
    btn.addEventListener('mouseover', () => highlight(Number(btn.dataset.val)));
    btn.addEventListener('mouseout',  () => highlight(selectedStars));
    btn.addEventListener('click',     () => { selectedStars = Number(btn.dataset.val); highlight(selectedStars); });
  });
  function highlight(n) {
    document.querySelectorAll('.star-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.val) <= n));
  }

  async function loadReviews() {
    const { data } = await sb.from('book_reviews')
      .select('*, profiles(full_name, block_section)')
      .eq('community_id', profile.community_id)
      .order('created_at', { ascending: false })
      .limit(20);
    renderReviews(data || []);
  }

  function renderReviews(reviews) {
    const wall = document.getElementById('clubWall');
    if (!reviews.length) {
      wall.innerHTML = `<div class="empty-state">
        <img src="assets/mascot.png" alt="" style="width:80px;margin:0 auto var(--sp-3)">
        <h3>No reviews yet</h3>
        <p>Be the first to write one!</p>
      </div>`;
      return;
    }
    wall.innerHTML = reviews.map(r => {
      const initials = r.profiles?.full_name?.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase() || '?';
      const stars = '★'.repeat(r.rating) + `<span style="color:#ddd">${'★'.repeat(5-r.rating)}</span>`;
      return `
        <div class="wall-post">
          <div class="wall-post-header">
            <div class="avatar">${initials}</div>
            <div><strong>${r.profiles?.full_name||'A parent'}</strong>
            <span class="text-xs text-soft">${r.profiles?.block_section||''} · ${timeAgo(r.created_at)}</span></div>
          </div>
          <div class="wall-post-book">
            <div class="wall-cover ${coverColour(r.book_title)}">${r.book_title}</div>
            <div><h4>${r.book_title}</h4>
            <div class="wall-stars"><span style="color:var(--marigold)">${stars}</span></div></div>
          </div>
          ${r.review_text ? `<p class="wall-review">"${r.review_text}"</p>` : ''}
          <div class="wall-reactions">
            <button class="reaction-btn" onclick="addReaction('${r.id}','❤️',this)">❤️ <span>0</span></button>
            <button class="reaction-btn" onclick="addReaction('${r.id}','📚',this)">📚 <span>0</span></button>
            <button class="reaction-btn reaction-add">+ React</button>
          </div>
        </div>`;
    }).join('');
  }

  window.addReaction = async (reviewId, emoji, btn) => {
    const { error } = await sb.from('reactions').insert({ review_id: reviewId, parent_id: user.id, emoji });
    if (!error) {
      const span = btn.querySelector('span');
      span.textContent = Number(span.textContent) + 1;
    }
  };

  // Submit review
  document.getElementById('addBookForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('reviewTitle')?.value?.trim();
    if (!title || !selectedStars) { showToast('Please add a title and rating.', 'error'); return; }
    const btn = e.target.querySelector('button[type=submit]') || e.target.querySelector('.btn-primary');
    setLoading(btn, true, 'Posting…');
    const { error } = await sb.from('book_reviews').insert({
      author_id: user.id,
      community_id: profile.community_id,
      book_title: title,
      rating: selectedStars,
      review_text: document.getElementById('reviewText')?.value?.trim() || null
    });
    setLoading(btn, false);
    if (error) { showToast('Could not post review.', 'error'); return; }
    await checkAndAwardBadge(user.id, 'reviewer');
    showToast('Review posted!', 'success');
    document.getElementById('reviewTitle').value = '';
    document.getElementById('reviewText').value = '';
    selectedStars = 0;
    highlight(0);
    await loadReviews();
  });

  function timeAgo(ts) {
    const s = Math.floor((Date.now() - new Date(ts)) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s/60)} min ago`;
    if (s < 86400) return `${Math.floor(s/3600)} hr ago`;
    return `${Math.floor(s/86400)} days ago`;
  }

  await loadReviews();
});
