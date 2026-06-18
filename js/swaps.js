// ReadSwap — My Swaps (wired to Supabase)
document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireAuth();
  if (!user) return;

  const profile = await getProfile(user.id);

  async function loadSwaps() {
    // Incoming: someone wants MY book, status pending
    const { data: incoming } = await sb.from('swap_requests')
      .select('*, books!book_id(title,owner_id), books!offered_book_id(title), profiles!requester_id(full_name, block_section)')
      .eq('status', 'pending')
      .neq('requester_id', user.id);

    // My outgoing + active
    const { data: mine } = await sb.from('swap_requests')
      .select('*, books!book_id(title, photo_url), books!offered_book_id(title), profiles!requester_id(full_name, block_section)')
      .eq('requester_id', user.id)
      .in('status', ['pending','accepted','completed'])
      .order('created_at', { ascending: false });

    renderIncoming(incoming?.filter(r => r.books?.owner_id === user.id) || []);
    renderMine(mine || []);
  }

  function renderIncoming(swaps) {
    const section = document.getElementById('incomingSection');
    const container = document.getElementById('incomingList');
    const badge = document.getElementById('incomingCount');
    if (!swaps.length) { section.hidden = true; return; }
    section.hidden = false;
    if (badge) badge.textContent = swaps.length;
    container.innerHTML = swaps.map(s => `
      <div class="swap-card swap-card-urgent" id="swap-${s.id}">
        <div class="swap-card-books">
          <div class="swap-book">
            <div class="swap-cover ${coverColour(s.books?.title || '')}"><span>${s.books?.title || 'Your book'}</span></div>
            <span class="swap-book-label">Your book</span>
          </div>
          <div class="swap-arrow">⇄</div>
          <div class="swap-book">
            <div class="swap-cover ${coverColour(s['books!offered_book_id']?.title || 'offer')}"><span>${s['books!offered_book_id']?.title || 'Their offer'}</span></div>
            <span class="swap-book-label">Their offer</span>
          </div>
        </div>
        <div class="swap-card-info">
          <div class="swap-party">
            <div class="avatar" style="width:36px;height:36px;font-size:0.8rem">${(s.profiles?.full_name||'?')[0]}</div>
            <div><strong>${s.profiles?.full_name || 'A parent'}</strong>
            <span class="text-xs text-soft">${s.profiles?.block_section || ''}</span></div>
          </div>
          <div class="swap-card-actions">
            <button class="btn btn-primary" onclick="acceptSwap('${s.id}')">Accept swap</button>
            <button class="btn btn-secondary" onclick="declineSwap('${s.id}')">Decline</button>
          </div>
        </div>
      </div>`).join('');
  }

  function renderMine(swaps) {
    const container = document.getElementById('mySwapsList');
    if (!swaps.length) {
      container.innerHTML = `<div class="empty-state">
        <img src="assets/mascot.png" alt="" style="width:80px;margin:0 auto var(--sp-3)">
        <h3>No swaps yet</h3>
        <p>Browse books in your circle and send your first swap request.</p>
        <a href="browse.html" class="btn btn-primary" style="margin-top:var(--sp-3)">Browse books</a>
      </div>`;
      return;
    }
    container.innerHTML = swaps.map(s => {
      const isAccepted = s.status === 'accepted';
      const isDone = s.status === 'completed';
      return `
        <div class="swap-card ${isDone ? 'swap-card-done' : ''}" id="swap-${s.id}">
          <div class="swap-card-books">
            <div class="swap-book">
              <div class="swap-cover ${coverColour(s['books!offered_book_id']?.title || 'offer')}">
                <span>${s['books!offered_book_id']?.title || 'Your book'}</span>
              </div>
              <span class="swap-book-label">Your offer</span>
            </div>
            <div class="swap-arrow">⇄</div>
            <div class="swap-book">
              <div class="swap-cover ${coverColour(s.books?.title || '')}"><span>${s.books?.title || 'Their book'}</span></div>
              <span class="swap-book-label">Their book</span>
            </div>
          </div>
          <div class="swap-card-info">
            <div class="swap-party">
              <div class="avatar" style="width:36px;height:36px;font-size:0.8rem">${(s.profiles?.full_name||'?')[0]}</div>
              <div><strong>${s.profiles?.full_name || 'A parent'}</strong>
              <span class="text-xs text-soft">${s.profiles?.block_section || ''}</span></div>
            </div>
            <div class="swap-status-pill ${isDone ? 'status-done' : isAccepted ? 'status-active' : ''}">
              ${isDone ? '🎉 Completed' : isAccepted ? '✅ Accepted — arrange handover' : '⏳ Pending their response'}
            </div>
            ${isAccepted ? `
              <div class="swap-chat" id="chat-${s.id}"></div>
              <div class="chat-input-row">
                <input type="text" class="chat-input" placeholder="Send a message…" id="chatInput-${s.id}"
                  onkeydown="if(event.key==='Enter') sendMsg('${s.id}')">
                <button class="btn btn-primary btn-sm" onclick="sendMsg('${s.id}')">Send</button>
              </div>
              <div class="swap-card-actions" style="margin-top:var(--sp-3)">
                <button class="btn btn-secondary btn-sm" onclick="markDone('${s.id}')">Mark as completed ✓</button>
              </div>` : ''}
          </div>
        </div>`;
    }).join('');

    // Load chat messages for accepted swaps
    swaps.filter(s => s.status === 'accepted').forEach(s => loadChat(s.id));
  }

  async function loadChat(swapId) {
    const { data: msgs } = await sb.from('swap_messages')
      .select('*, profiles(full_name)')
      .eq('swap_id', swapId)
      .order('created_at', { ascending: true });

    const chatEl = document.getElementById(`chat-${swapId}`);
    if (!chatEl) return;
    chatEl.innerHTML = (msgs || []).map(m => {
      const isMe = m.sender_id === user.id;
      return `<div class="chat-msg ${isMe ? 'chat-me' : 'chat-them'}">
        <div class="chat-bubble">${m.message}</div>
        <span class="chat-time">${new Date(m.created_at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</span>
      </div>`;
    }).join('');
    chatEl.scrollTop = chatEl.scrollHeight;

    // Subscribe to realtime messages
    sb.channel(`chat-${swapId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'swap_messages', filter: `swap_id=eq.${swapId}` },
        payload => {
          const m = payload.new;
          const isMe = m.sender_id === user.id;
          const div = document.createElement('div');
          div.className = `chat-msg ${isMe ? 'chat-me' : 'chat-them'}`;
          div.innerHTML = `<div class="chat-bubble">${m.message}</div><span class="chat-time">Just now</span>`;
          chatEl.appendChild(div);
          chatEl.scrollTop = chatEl.scrollHeight;
        })
      .subscribe();
  }

  window.sendMsg = async (swapId) => {
    const input = document.getElementById(`chatInput-${swapId}`);
    const text = input?.value?.trim();
    if (!text) return;
    input.value = '';
    await sb.from('swap_messages').insert({ swap_id: swapId, sender_id: user.id, message: text });
  };

  window.acceptSwap = async (swapId) => {
    await sb.from('swap_requests').update({ status: 'accepted', updated_at: new Date().toISOString() }).eq('id', swapId);
    showToast('Swap accepted! Chat is now open.', 'success');
    await loadSwaps();
  };

  window.declineSwap = async (swapId) => {
    await sb.from('swap_requests').update({ status: 'declined' }).eq('id', swapId);
    // Restore book to available
    const { data: sr } = await sb.from('swap_requests').select('book_id').eq('id', swapId).single();
    if (sr?.book_id) await sb.from('books').update({ status: 'available' }).eq('id', sr.book_id);
    showToast('Swap declined.', 'info');
    await loadSwaps();
  };

  window.markDone = async (swapId) => {
    await sb.from('swap_requests').update({ status: 'completed', updated_at: new Date().toISOString() }).eq('id', swapId);
    // Update book status
    const { data: sr } = await sb.from('swap_requests').select('book_id, requester_id').eq('id', swapId).single();
    if (sr?.book_id) await sb.from('books').update({ status: 'swapped' }).eq('id', sr.book_id);
    // Award stars to both parties
    await awardStars(user.id, 5, 'Completed a swap', swapId);
    if (sr?.requester_id && sr.requester_id !== user.id) await awardStars(sr.requester_id, 5, 'Completed a swap', swapId);
    await checkAndAwardBadge(user.id, 'first-swap');
    showToast('Swap completed! +5 stars earned 🎉', 'success');
    await loadSwaps();
  };

  await loadSwaps();
});
