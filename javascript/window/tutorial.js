//
// Krátký úvodní průvodce při první návštěvě (pamatuje si to v localStorage).
//

const STORAGE_KEY = 'mapaSkoly.tutorialSeen.v1';

function wasSeen() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false; // soukromý režim apod.
  }
}

function remember() {
  try {
    window.localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // nevadí, průvodce se ukáže příště znovu
  }
}

export function createTutorial() {
  const el = document.getElementById('tutorial');
  const closeBtn = document.getElementById('btnTutorialClose');
  let previouslyFocused = null;

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      close();
    } else if (event.key === 'Tab') {
      event.preventDefault(); // v okně je jediné tlačítko, focus zůstává na něm
      closeBtn?.focus();
    }
  }

  function open() {
    if (!el) return;
    previouslyFocused = document.activeElement;
    el.classList.remove('hidden');
    closeBtn?.focus();
    document.addEventListener('keydown', onKeyDown);
  }

  function close() {
    if (!el || el.classList.contains('hidden')) return;
    el.classList.add('hidden');
    remember();
    document.removeEventListener('keydown', onKeyDown);
    previouslyFocused?.focus?.();
  }

  closeBtn?.addEventListener('click', close);
  el?.addEventListener('click', (event) => {
    if (event.target === el) close();
  });
  document.querySelectorAll('[data-open-tutorial]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      open();
    });
  });

  return {
    open,
    close,
    openIfFirstVisit() {
      if (!wasSeen()) open();
    }
  };
}
