//
// Krátká zpráva dole na obrazovce ("Odkaz zkopírován").
//

let hideTimer = 0;

export function showToast(message, ms = 2400) {
  const el = document.getElementById('toast');
  if (!el) return;

  el.textContent = message;
  el.classList.remove('hidden');
  requestAnimationFrame(() => el.classList.add('show'));

  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.classList.add('hidden'), 250);
  }, ms);
}
