import { getRouteSummary } from '../core/bfs.js';
import { buildRouteSteps } from '../core/steps.js';
import { floorLabel, czechPlural } from '../core/format.js';
import { copyText } from '../core/clipboard.js';

/**
 * Blok Navigace: Odkud/Kam (našeptávač s klávesnicí), textové kroky trasy, "Další krok", sdílení, mobilní panely.
 */
export function createNavigation({ scenes, initialSceneId, onRequestRoute, onClearRoute, onGoToScene, getShareUrl }) {
  const $ = (id) => document.getElementById(id);
  const inputStart = $('inputStart');
  const inputTarget = $('inputTarget');
  const btnSwap = $('btnSwapRoute');
  const btnClear = $('btnClearRoute');
  const btnShare = $('btnShareRoute');
  const btnPrev = $('btnPrevStep');
  const btnNext = $('btnNextStep');
  const routeResultEl = $('routeResult');
  const routeStatsEl = $('routeStats');
  const routeStepsEl = $('routeSteps');
  const mapPanel = $('mapPanel');
  const navPanel = $('navPanel');
  const btnMobileMap = $('btnMobileMap');
  const btnMobileNav = $('btnMobileNav');

  let selectedStartId = initialSceneId;
  let selectedTargetId = null;
  let currentSceneId = initialSceneId;
  let routePath = [];

  const titleOf = (id) => scenes[id]?.title || id;
  const sceneEntries = Object.entries(scenes).map(([id, data]) => ({ id, title: data.title || id, floor: data.floor ?? 0 }));
  const normalizeText = (str) => str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // ---------- Našeptávač (myš, dotyk i klávesnice: šipky, Enter, Esc) ----------
  function setupAutocomplete(inputEl, listEl, onPick, getSelectedId) {
    let items = [];
    let active = -1;

    inputEl.setAttribute('role', 'combobox');
    inputEl.setAttribute('aria-autocomplete', 'list');
    inputEl.setAttribute('aria-expanded', 'false');
    inputEl.setAttribute('aria-controls', listEl.id);
    listEl.setAttribute('role', 'listbox');

    function close() {
      listEl.classList.add('hidden');
      inputEl.setAttribute('aria-expanded', 'false');
      inputEl.removeAttribute('aria-activedescendant');
      active = -1;
    }

    function pick(item) {
      inputEl.value = item.title;
      close();
      onPick(item.id);
    }

    function setActive(index) {
      active = index;
      [...listEl.children].forEach((li, i) => li.classList.toggle('is-active', i === index));
      if (index >= 0) {
        inputEl.setAttribute('aria-activedescendant', `${listEl.id}-${index}`);
        listEl.children[index]?.scrollIntoView({ block: 'nearest' });
      }
    }

    function render(query) {
      const q = normalizeText(query.trim());
      items = sceneEntries
        .filter((item) => !q || normalizeText(item.title).includes(q) || normalizeText(item.id).includes(q))
        .sort((a, b) => Number(normalizeText(b.title).startsWith(q)) - Number(normalizeText(a.title).startsWith(q)));

      listEl.innerHTML = '';
      active = -1;
      if (items.length === 0) return close();

      items.forEach((item, i) => {
        const li = document.createElement('li');
        li.id = `${listEl.id}-${i}`;
        li.setAttribute('role', 'option');
        const name = document.createElement('span');
        name.textContent = item.title; // textContent: název z JSONu se nikdy nevloží jako HTML
        const floor = document.createElement('small');
        floor.textContent = floorLabel(item.floor, { short: true });
        li.append(name, floor);
        li.addEventListener('mousedown', (e) => {
          e.preventDefault(); // mousedown proběhne před blur na inputu
          pick(item);
        });
        listEl.appendChild(li);
      });
      listEl.classList.remove('hidden');
      inputEl.setAttribute('aria-expanded', 'true');
    }

    inputEl.addEventListener('focus', () => {
      inputEl.select(); // hned jde psát nové místo
      render(inputEl.value);
    });
    inputEl.addEventListener('input', () => render(inputEl.value));
    inputEl.addEventListener('keydown', (e) => {
      const open = !listEl.classList.contains('hidden');
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!open) render(inputEl.value);
        setActive(Math.min(active + 1, items.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive(Math.max(active - 1, 0));
      } else if (e.key === 'Enter' && open) {
        e.preventDefault();
        const choice = items[active] ?? (inputEl.value.trim() ? items[0] : null);
        if (choice) pick(choice);
      } else if (e.key === 'Escape') {
        close();
      }
    });
    inputEl.addEventListener('blur', () => {
      setTimeout(() => {
        close();
        // Nedopsané nebo nesmyslné pole se vrátí na naposledy vybrané místo.
        const id = getSelectedId();
        const typed = normalizeText(inputEl.value.trim());
        if (!id) {
          if (!typed) inputEl.value = '';
        } else if (typed !== normalizeText(titleOf(id))) {
          inputEl.value = titleOf(id);
        }
      }, 120);
    });
  }

  function triggerRouteIfReady() {
    if (selectedStartId && selectedTargetId && typeof onRequestRoute === 'function') {
      onRequestRoute(selectedStartId, selectedTargetId);
    }
  }

  setupAutocomplete(inputStart, $('listStart'), (id) => { selectedStartId = id; triggerRouteIfReady(); }, () => selectedStartId);
  setupAutocomplete(inputTarget, $('listTarget'), (id) => { selectedTargetId = id; triggerRouteIfReady(); }, () => selectedTargetId);
  $('navForm')?.addEventListener('submit', (e) => e.preventDefault());

  if (inputStart && scenes[initialSceneId]) inputStart.value = titleOf(initialSceneId);

  btnSwap?.addEventListener('click', () => {
    [selectedStartId, selectedTargetId] = [selectedTargetId, selectedStartId];
    inputStart.value = selectedStartId ? titleOf(selectedStartId) : '';
    inputTarget.value = selectedTargetId ? titleOf(selectedTargetId) : '';
    triggerRouteIfReady();
  });

  function hideRoute() {
    routePath = [];
    routeResultEl?.classList.add('hidden');
    btnClear?.classList.add('hidden');
    if (routeStepsEl) routeStepsEl.innerHTML = '';
  }

  btnClear?.addEventListener('click', () => {
    selectedTargetId = null;
    inputTarget.value = '';
    hideRoute();
    if (typeof onClearRoute === 'function') onClearRoute();
  });

  btnShare?.addEventListener('click', async () => {
    const url = typeof getShareUrl === 'function' ? getShareUrl() : window.location.href;
    if (await copyText(url)) {
      const original = btnShare.textContent;
      btnShare.textContent = 'Odkaz zkopírován!';
      setTimeout(() => { btnShare.textContent = original; }, 2000);
    } else {
      window.prompt('Zkopírujte odkaz na trasu:', url);
    }
  });

  // ---------- Kroky trasy ----------
  function updateStepState() {
    if (!routeStepsEl || routePath.length === 0) return;
    const idx = routePath.indexOf(currentSceneId);

    [...routeStepsEl.children].forEach((li, i) => {
      li.classList.toggle('is-current', i === idx);
      li.classList.toggle('is-done', idx > -1 && i < idx);
      if (i === idx) {
        li.setAttribute('aria-current', 'step');
        li.scrollIntoView({ block: 'nearest' });
      } else {
        li.removeAttribute('aria-current');
      }
    });

    if (btnPrev) btnPrev.disabled = idx <= 0;
    if (btnNext) {
      if (idx === -1) {
        btnNext.textContent = 'Přepočítat trasu odsud';
        btnNext.disabled = false;
      } else if (idx === routePath.length - 1) {
        btnNext.textContent = 'Jste v cíli ✓';
        btnNext.disabled = true;
      } else {
        btnNext.textContent = 'Další krok ›';
        btnNext.disabled = false;
      }
    }
  }

  btnNext?.addEventListener('click', () => {
    const idx = routePath.indexOf(currentSceneId);
    if (idx === -1) {
      if (selectedTargetId) onRequestRoute?.(currentSceneId, selectedTargetId);
    } else if (idx < routePath.length - 1) {
      onGoToScene?.(routePath[idx + 1]);
    }
  });
  btnPrev?.addEventListener('click', () => {
    const idx = routePath.indexOf(currentSceneId);
    if (idx > 0) onGoToScene?.(routePath[idx - 1]);
  });

  function displayRoute(startId, targetId, path) {
    selectedStartId = startId;
    selectedTargetId = targetId;
    if (inputStart) inputStart.value = titleOf(startId);
    if (inputTarget) inputTarget.value = titleOf(targetId);

    routeResultEl?.classList.remove('hidden');
    btnClear?.classList.remove('hidden');
    if (routeStepsEl) routeStepsEl.innerHTML = '';

    if (!path || path.length === 0) {
      routePath = [];
      if (routeStatsEl) routeStatsEl.textContent = 'Cesta mezi těmito místy nebyla nalezena.';
      btnPrev?.classList.add('hidden');
      btnNext?.classList.add('hidden');
      return;
    }
    btnPrev?.classList.remove('hidden');
    btnNext?.classList.remove('hidden');
    routePath = path;

    const summary = getRouteSummary(scenes, path);
    if (routeStatsEl && summary) {
      const floorInfo = summary.floorChanges > 0
        ? `${floorLabel(summary.startFloor, { short: true })} → ${floorLabel(summary.endFloor, { short: true })}`
        : `Stejné patro (${floorLabel(summary.startFloor, { short: true })})`;
      routeStatsEl.textContent = `${summary.steps} ${czechPlural(summary.steps, 'krok', 'kroky', 'kroků')} • ${floorInfo}`;
    }

    buildRouteSteps(scenes, path).forEach((step) => {
      const li = document.createElement('li');
      li.className = `route-step kind-${step.kind}`;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'route-step-btn';
      button.textContent = step.text;
      button.addEventListener('click', () => onGoToScene?.(step.sceneId));
      li.appendChild(button);
      routeStepsEl?.appendChild(li);
    });
    updateStepState();
  }

  // Místnost se změnila: aktualizuje "Odkud" (bez trasy) a zvýraznění kroku (s trasou).
  function syncCurrentLocation(sceneId) {
    if (!scenes[sceneId]) return;
    currentSceneId = sceneId;
    if (!selectedTargetId) {
      selectedStartId = sceneId;
      if (inputStart) inputStart.value = titleOf(sceneId);
    }
    updateStepState();
  }

  // ---------- Mobilní panely (<= 768px) ----------
  function toggleMobileDrawer(target) {
    const isMap = target === 'map';
    const openMap = isMap && !mapPanel.classList.contains('mobile-open');
    const openNav = !isMap && !navPanel.classList.contains('mobile-open');
    mapPanel.classList.toggle('mobile-open', openMap);
    navPanel.classList.toggle('mobile-open', openNav);
    btnMobileMap?.classList.toggle('active', openMap);
    btnMobileNav?.classList.toggle('active', openNav);
  }
  btnMobileMap?.addEventListener('click', () => toggleMobileDrawer('map'));
  btnMobileNav?.addEventListener('click', () => toggleMobileDrawer('nav'));

  return { displayRoute, syncCurrentLocation, hideRoute };
}
