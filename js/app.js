// ReadSwap — App core
// Initialises the Supabase client and exposes helpers used by every page

const SUPABASE_URL = 'https://abccfzniblzdpabszqbb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_am-V1Gz14Y_-jJxTfM6vCw_ZAMogjn8';

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── Auth helpers ──────────────────────────────────────────────
async function getUser() {
  const { data: { user } } = await sb.auth.getUser();
  return user;
}

async function getProfile(userId) {
  const { data } = await sb.from('profiles').select('*, communities(name,type)').eq('id', userId).single();
  return data;
}

// Redirect to login if not authenticated
async function requireAuth() {
  const user = await getUser();
  if (!user) {
    window.location.href = 'login.html';
    return null;
  }
  return user;
}

// Redirect to dashboard if already logged in (for login/signup pages)
async function redirectIfLoggedIn() {
  const user = await getUser();
  if (user) window.location.href = 'dashboard.html';
}

// ── Stars helpers ─────────────────────────────────────────────
async function awardStars(parentId, amount, reason, swapId = null) {
  await sb.from('stars_ledger').insert({ parent_id: parentId, amount, reason, swap_id: swapId });
  await sb.from('profiles').update({ stars_balance: sb.rpc('increment', { x: amount }) }).eq('id', parentId);
  // Simpler direct update:
  const { data: profile } = await sb.from('profiles').select('stars_balance').eq('id', parentId).single();
  if (profile) {
    await sb.from('profiles').update({ stars_balance: (profile.stars_balance || 0) + amount }).eq('id', parentId);
  }
}

// ── Badge helpers ─────────────────────────────────────────────
async function checkAndAwardBadge(parentId, slug) {
  const { data: badge } = await sb.from('badges').select('id').eq('slug', slug).single();
  if (!badge) return;
  const { error } = await sb.from('parent_badges').insert({ parent_id: parentId, badge_id: badge.id });
  // error means already has badge (unique constraint) — that's fine, ignore it
}

// ── UI helpers ────────────────────────────────────────────────
function showError(elementId, message) {
  const el = document.getElementById(elementId);
  if (el) { el.textContent = message; el.hidden = false; }
}

function hideError(elementId) {
  const el = document.getElementById(elementId);
  if (el) el.hidden = true;
}

function setLoading(btn, loading, loadingText = 'Please wait…') {
  if (loading) {
    btn.dataset.originalText = btn.textContent;
    btn.textContent = loadingText;
    btn.disabled = true;
  } else {
    btn.textContent = btn.dataset.originalText || btn.textContent;
    btn.disabled = false;
  }
}

function showToast(message, type = 'success') {
  const existing = document.getElementById('bb-toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.id = 'bb-toast';
  toast.className = 'bb-toast bb-toast-' + type;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.classList.add('visible'), 10);
  setTimeout(() => { toast.classList.remove('visible'); setTimeout(() => toast.remove(), 300); }, 3000);
}

// ── Condition display helper ──────────────────────────────────
function conditionLabel(c) {
  return { 'like-new': '✨ Like new', 'a-bit-loved': '📖 A bit loved', 'well-read': '💛 Well read' }[c] || c;
}
function conditionClass(c) {
  return { 'like-new': 'tag-like-new', 'a-bit-loved': 'tag-good', 'well-read': 'tag-well-loved' }[c] || '';
}

// ── Cover colour helper ───────────────────────────────────────
const COVER_COLOURS = ['cover-marigold','cover-sky','cover-pink','cover-tangerine','cover-leaf'];
function coverColour(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = str.charCodeAt(i) + ((h << 5) - h);
  return COVER_COLOURS[Math.abs(h) % COVER_COLOURS.length];
}
