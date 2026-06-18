// ReadSwap — Add Book (wired to Supabase)
document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireAuth();
  if (!user) return;

  const profile = await getProfile(user.id);

  // Have/Want toggle
  const listingTypeHave = document.getElementById('listingTypeHave');
  const listingTypeWant = document.getElementById('listingTypeWant');
  const conditionInputs = document.querySelectorAll('input[name="condition"]');
  const conditionWantHint = document.getElementById('conditionWantHint');
  const photoLabel = document.getElementById('photoLabel');
  const swapTypeField = document.getElementById('swapTypeField');

  function applyListingType(type) {
    const isWant = type === 'want';
    conditionInputs.forEach(i => i.required = !isWant);
    if (conditionWantHint) conditionWantHint.hidden = !isWant;
    if (photoLabel) photoLabel.innerHTML = isWant
      ? 'Cover photo <span class="text-soft">(optional)</span>'
      : 'Book photo <span class="text-soft">(optional, but helps a lot)</span>';
    if (swapTypeField) swapTypeField.hidden = isWant;
  }

  listingTypeHave?.addEventListener('change', () => applyListingType('have'));
  listingTypeWant?.addEventListener('change', () => applyListingType('want'));
  applyListingType('have');

  // Photo preview
  const fileInput = document.getElementById('bookPhotoInput');
  const chooseBtn = document.getElementById('choosePhotoBtn');
  const photoEmpty = document.getElementById('photoEmpty');
  const photoPreview = document.getElementById('photoPreview');
  const photoPreviewImg = document.getElementById('photoPreviewImg');
  const removePhotoBtn = document.getElementById('removePhotoBtn');
  let selectedFile = null;

  chooseBtn?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    selectedFile = file;
    const reader = new FileReader();
    reader.onload = e => {
      photoPreviewImg.src = e.target.result;
      photoEmpty.hidden = true;
      photoPreview.hidden = false;
    };
    reader.readAsDataURL(file);
  });
  removePhotoBtn?.addEventListener('click', () => {
    selectedFile = null;
    if (fileInput) fileInput.value = '';
    photoPreviewImg.src = '';
    photoPreview.hidden = true;
    photoEmpty.hidden = false;
  });

  // Form submit
  const form = document.getElementById('addBookForm');
  const conditionError = document.getElementById('conditionError');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const isWant = listingTypeWant?.checked;
    const condition = form.querySelector('input[name="condition"]:checked');
    if (!isWant && !condition) {
      conditionError.hidden = false;
      document.getElementById('conditionField').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    conditionError.hidden = true;
    if (!form.checkValidity()) { form.reportValidity(); return; }

    const submitBtn = form.querySelector('button[type=submit]');
    setLoading(submitBtn, true, 'Adding to your shelf…');

    // Upload photo if selected
    let photoUrl = null;
    if (selectedFile) {
      const ext = selectedFile.name.split('.').pop();
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error: uploadError } = await sb.storage.from('book-covers').upload(path, selectedFile);
      if (!uploadError) {
        const { data: urlData } = sb.storage.from('book-covers').getPublicUrl(path);
        photoUrl = urlData?.publicUrl;
      }
    }

    // Insert book
    const { error } = await sb.from('books').insert({
      owner_id: user.id,
      community_id: profile.community_id,
      title: document.getElementById('bookTitle').value.trim(),
      author: document.getElementById('bookAuthor').value.trim(),
      condition: condition?.value || null,
      listing_type: isWant ? 'want' : 'have',
      swap_type: document.getElementById('swapType')?.value || 'swap',
      age_range: document.getElementById('ageRange')?.value || null,
      photo_url: photoUrl,
      status: 'available'
    });

    setLoading(submitBtn, false);
    if (error) { showToast('Something went wrong. Please try again.', 'error'); return; }

    // Award 2 stars for listing
    await awardStars(user.id, 2, 'Listed a book');
    await checkAndAwardBadge(user.id, 'first-listing');

    showToast('Book added! +2 stars earned ⭐', 'success');
    setTimeout(() => { window.location.href = 'my-books.html'; }, 1200);
  });
});
