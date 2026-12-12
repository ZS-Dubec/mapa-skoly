//
// Načítací obrazovka uprostřed 360° pohledu (kroutící se kruh + pruh průběhu).
//   boot  = celá obrazovka při startu aplikace
//   scene = malá karta, když se mezi místnostmi načítá nové panorama (ukáže se, až když to trvá)
//   error = chybová zpráva (+ tlačítko "Zkusit znovu")
//

const MIN_BOOT_MS = 650; // aby úvodní animace jen neprobliknula
const SCENE_DELAY_MS = 180; // rychlé načtení (z cache) nemá nic ukazovat
const MIN_SCENE_MS = 380;

export function createLoadingOverlay() {
  const el = document.getElementById('loadingOverlay');
  const viewPanel = document.getElementById('viewPanel');
  const titleEl = el?.querySelector('[data-loading-title]');
  const subEl = el?.querySelector('[data-loading-sub]');
  const fillEl = el?.querySelector('[data-loading-fill]');
  const retryEl = el?.querySelector('[data-loading-retry]');

  let mode = 'boot';
  let visible = true;
  let shownAt = performance.now();
  let showTimer = 0;
  let hideTimer = 0;

  function render() {
    if (!el) return;
    el.classList.toggle('is-hidden', !visible);
    el.classList.toggle('is-boot', mode === 'boot');
    el.classList.toggle('is-scene', mode === 'scene');
    el.classList.toggle('is-error', mode === 'error');
    el.setAttribute('aria-hidden', visible ? 'false' : 'true');
    viewPanel?.setAttribute('aria-busy', visible && mode !== 'error' ? 'true' : 'false');
  }

  function setText(title, sub) {
    if (title !== undefined && titleEl) titleEl.textContent = title;
    if (sub !== undefined && subEl) subEl.textContent = sub;
  }

  function show(nextMode, title, sub) {
    clearTimeout(hideTimer);
    mode = nextMode;
    setText(title, sub);
    if (!visible) {
      visible = true;
      shownAt = performance.now();
      setProgress(null);
    }
    render();
  }

  // null = neznámý průběh (animovaný pruh), číslo 0 až 1 = skutečný průběh stahování
  function setProgress(fraction) {
    if (!el || !fillEl) return;
    const known = typeof fraction === 'number' && Number.isFinite(fraction);
    el.classList.toggle('is-indeterminate', !known);
    fillEl.style.width = known ? `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%` : '';
  }

  setProgress(null);
  render();

  return {
    update(title, sub) {
      setText(title, sub);
    },

    progress(fraction, text) {
      if (!visible) return;
      setProgress(fraction);
      if (text) setText(undefined, text);
    },

    // Začalo se načítat panorama jiné místnosti.
    sceneStart(label) {
      if (mode === 'error' && visible) return;
      if (mode === 'boot' && visible) return;
      clearTimeout(showTimer);
      showTimer = setTimeout(() => show('scene', label || 'Načítám panorama…', ''), SCENE_DELAY_MS);
    },

    // Panorama je načtené (nebo selhalo): schovat.
    done() {
      clearTimeout(showTimer);
      if (!visible) return;
      const minVisible = mode === 'boot' ? MIN_BOOT_MS : MIN_SCENE_MS;
      const wait = Math.max(0, minVisible - (performance.now() - shownAt));
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        visible = false;
        mode = 'scene';
        render();
      }, wait);
    },

    error(title, sub, { retry = true } = {}) {
      clearTimeout(showTimer);
      show('error', title, sub);
      if (retryEl) {
        retryEl.classList.toggle('hidden', !retry);
        retryEl.onclick = () => window.location.reload();
      }
    },

    isVisible: () => visible
  };
}
