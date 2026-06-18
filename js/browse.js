// ReadSwap — Browse (wired to Supabase)
document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireAuth();
  if (!user) return;

  const profile = await getProfile(user.id);
  let allBooks = [];
  let activeCondition = 'all', activeType = 'all', searchTerm = '';

  async function loadBooks() {
    const { data } = await sb.from('books')
      .select('*, profiles(full_name, block_section)')
      .eq('community_id', profile.community_id)
      .eq('listing_type', 'have')
      .eq('status', 'available')
      .neq('owner_id', user.id)
      .order('created_at', { ascending: false });

    allBooks = data || [];
    renderBooks();
  }

  function renderBooks() {
    const grid = document.getElementById('browseGrid');
    const filtered = allBooks.filter(b => {
      const matchSearch = !searchTerm ||
        b.title.toLowerCase().includes(searchTerm) ||
        (b.author || '').toLowerCase().includes(searchTerm);
      const matchCond = activeCondition === 'all' || b.condition === activeCondition;
      const matchType = activeType === 'all' || b.swap_type === activeType;
      return matchSearch && matchCond && matchType;
    });

    document.getElementById('resultCount').textContent = filtered.length;

    if (!filtered.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <img src="assets/mascot.png" alt="" style="width:80px;margin:0 auto var(--sp-3)">
        <h3>No books found</h3>
        <p>Try a different search or filter, or check back soon.</p>
      </div>`;
      return;
    }

    grid.innerHTML = filtered.map(b => `
      <div class="browse-card">
        <div class="browse-card-cover ${coverColour(b.title)}">
          ${b.photo_url
            ? `<img src="${b.photo_url}" alt="${b.title}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.9;">`
            : `<span>${b.title}</span>`}
        </div>
        <div class="browse-card-body">
          <h4>${b.title}</h4>
          <p class="browse-card-author">${b.author || ''}</p>
          <div class="browse-card-meta">
            ${b.condition ? `<span class="tag ${conditionClass(b.condition)}" style="font-size:0.68rem">${conditionLabel(b.condition)}</span>` : ''}
            <span class="browse-card-loc">📍 ${b.profiles?.block_section || 'Community'}</span>
          </div>
          <div class="browse-card-type">${b.swap_type === 'lend' ? '📤 Lending only' : b.swap_type === 'either' ? '🤝 Either' : '🔄 Swap'}</div>
        </div>
        <button class="btn btn-primary btn-sm browse-req-btn"
          onclick="openSwapModal('${b.id}','${b.title.replace(/'/g,"\\'")}','${b.profiles?.full_name || 'this parent'}')">
          ${b.swap_type === 'lend' ? 'Request to borrow' : 'Request swap'}
        </button>
      </div>`).join('');
  }

  document.getElementById('searchInput').addEventListener('input', e => {
    searchTerm = e.target.value.trim().toLowerCase();
    renderBooks();
  });

  document.querySelectorAll('[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeCondition = btn.dataset.filter;
      renderBooks();
    });
  });

  document.querySelectorAll('[data-type]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-type]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeType = btn.dataset.type;
      renderBooks();
    });
  });

  await loadBooks();

  // Load my books for the offer dropdown in modal
  const { data: myBooks } = await sb.from('books')
    .select('id, title, condition')
    .eq('owner_id', user.id)
    .eq('listing_type', 'have')
    .eq('status', 'available');

  const radioGroup = document.querySelector('.radio-card-group');
  if (radioGroup && myBooks?.length) {
    radioGroup.innerHTML = myBooks.map(b => `
      <label class="radio-card">
        <input type="radio" name="offerBook" value="${b.id}">
        ${b.title} — <span class="tag ${conditionClass(b.condition)}" style="font-size:0.7rem">${conditionLabel(b.condition)}</span>
      </label>`).join('');
  }

  let currentBookId = null;

  window.openSwapModal = (bookId, title, owner) => {
    currentBookId = bookId;
    document.getElementById('modalBook').textContent = title;
    document.getElementById('modalOwner').textContent = owner;
    document.getElementById('swapModal').classList.add('open');
    document.body.style.overflow = 'hidden';
  };
  window.closeSwapModal = () => {
    document.getElementById('swapModal').classList.remove('open');
    document.body.style.overflow = '';
  };
  window.sendSwapRequest = async () => {
    const offered = document.querySelector('input[name="offerBook"]:checked');
    const { error } = await sb.from('swap_requests').insert({
      requester_id: user.id,
      book_id: currentBookId,
      offered_book_id: offered?.value || null,
      status: 'pending'
    });
    if (!offered?.value) { showToast('Please select a book to offer', 'error'); return; }
    closeSwapModal();
    if (error) { showToast('Could not send request. Try again.', 'error'); return; }
    // Mark requested book as pending
    await sb.from('books').update({ status: 'pending' }).eq('id', currentBookId);
    showToast('Swap request sent! ✅', 'success');
  };

  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSwapModal(); });
});
