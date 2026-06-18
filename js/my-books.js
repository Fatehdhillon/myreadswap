// ReadSwap — My Books (wired to Supabase)
document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireAuth();
  if (!user) return;

  // Tab switching
  document.querySelectorAll('.shelf-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.shelf-tab').forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected','false'); });
      tab.classList.add('active'); tab.setAttribute('aria-selected','true');
      document.querySelectorAll('.shelf-panel').forEach(p => p.hidden = true);
      document.getElementById('tab-' + tab.dataset.tab).hidden = false;
    });
  });

  async function loadBooks() {
    const { data: haveBooks } = await sb.from('books')
      .select('*')
      .eq('owner_id', user.id)
      .eq('listing_type', 'have')
      .neq('status', 'removed')
      .order('created_at', { ascending: false });

    const { data: wantBooks } = await sb.from('books')
      .select('*')
      .eq('owner_id', user.id)
      .eq('listing_type', 'want')
      .neq('status', 'removed')
      .order('created_at', { ascending: false });

    renderBooks('tab-have', haveBooks || [], 'have');
    renderBooks('tab-want', wantBooks || [], 'want');

    // Update tab counts
    const tabs = document.querySelectorAll('.shelf-tab');
    if (tabs[0]) tabs[0].textContent = `I Have (${haveBooks?.length || 0})`;
    if (tabs[1]) tabs[1].textContent = `I Want (${wantBooks?.length || 0})`;
  }

  function renderBooks(panelId, books, type) {
    const panel = document.getElementById(panelId);
    const grid = panel.querySelector('.shelf-grid');
    if (!grid) return;

    if (!books.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <img src="assets/mascot.png" alt="" style="width:80px;margin:0 auto var(--sp-3)">
        <h3>${type === 'have' ? 'No books listed yet' : 'No books wanted yet'}</h3>
        <p>${type === 'have' ? 'List a book your child has finished.' : 'Add a book you\'re looking for.'}</p>
        <a href="add-book.html" class="btn btn-primary" style="margin-top:var(--sp-3)">+ Add a book</a>
      </div>`;
      return;
    }

    grid.innerHTML = books.map(b => {
      const statusClass = b.status === 'pending' ? 'status-pending' : 'status-available';
      const statusText  = b.status === 'pending' ? '🔄 Swap requested' : '✅ Listed — waiting for a match';
      return `
        <div class="shelf-card">
          <div class="shelf-card-cover ${coverColour(b.title)}">
            ${b.photo_url ? `<img src="${b.photo_url}" alt="${b.title}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;">` : b.title}
          </div>
          <div class="shelf-card-body">
            <h4>${b.title}</h4>
            <p class="shelf-card-author">${b.author || ''}</p>
            <div class="shelf-card-tags">
              ${b.condition ? `<span class="tag ${conditionClass(b.condition)}">${conditionLabel(b.condition)}</span>` : ''}
              ${b.swap_type ? `<span class="tag" style="background:var(--sky-pale)">${b.swap_type}</span>` : ''}
            </div>
            <div class="shelf-card-status ${statusClass}"><span>${statusText}</span></div>
          </div>
          <div class="shelf-card-actions">
            <button class="btn btn-ghost btn-sm" onclick="removeBook('${b.id}', this)">Remove</button>
          </div>
        </div>`;
    }).join('');
  }

  window.removeBook = async (bookId, btn) => {
    if (!confirm('Remove this book from your shelf?')) return;
    setLoading(btn, true, '…');
    await sb.from('books').update({ status: 'removed' }).eq('id', bookId);
    showToast('Book removed', 'info');
    await loadBooks();
  };

  await loadBooks();
});
