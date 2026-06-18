document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-grade]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-grade]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const grade = btn.dataset.grade;
      document.querySelectorAll('.textbook-card').forEach(card => {
        card.classList.toggle('hidden', grade !== 'all' && card.dataset.grade !== grade);
      });
    });
  });
});
