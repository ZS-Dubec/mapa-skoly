import { arrivalYaw } from '../core/geometry.js';
import { floorLabel, round1 } from '../core/format.js';
import { pickPanorama } from '../core/photos.js';
import { copyText } from '../core/clipboard.js';
import { showToast } from './toast.js';

// České texty chyb Pannellum. Značky použijeme v handleru 'error', abychom poznali,
// jestli chybí fotka (-> placeholder), nebo jde o jiný problém (např. nepodporované WebGL).
const FILE_ERROR_MARK = 'se nepodařilo načíst';
const URL_ERROR_MARK = 'adresou panoramatu';

const STRINGS = {
  loadingLabel: 'Načítám…',
  loadButtonLabel: 'Klepnutím<br>načtete<br>panorama',
  genericWebGLError: 'Váš prohlížeč nepodporuje WebGL, které je potřeba k zobrazení 360° panoramat.',
  fileAccessError: `Soubor %s ${FILE_ERROR_MARK}.`,
  malformedURLError: `Něco není v pořádku s ${URL_ERROR_MARK}.`,
  textureSizeError: 'Panorama je pro toto zařízení příliš velké (%spx, zařízení zvládne %spx). Použijte menší verzi fotky.',
  unknownError: 'Neznámá chyba. Zkuste stránku načíst znovu.'
};

/**
 * Obal nad Pannellum.js pro 360° prohlížeč (blok View):
 * šipky, placeholder pro chybějící fotky, načítání, debug mód (Ctrl + Shift + D nebo ?debug=1).
 */
export function createViewer({
  containerId,
  scenes,
  initialSceneId,
  initialView = null,
  camera = {},
  preload = {},
  hooks = {},
  onSceneChange
}) {
  const containerEl = document.getElementById(containerId);
  const viewPanelEl = document.getElementById('viewPanel');
  const titleEl = document.getElementById('currentRoomTitle');
  const floorEl = document.getElementById('currentRoomFloor');
  const debugBadgeEl = document.getElementById('debugBadge');
  const fullscreenBtn = document.getElementById('btnFullscreen');
  const gyroBtn = document.getElementById('btnGyro');
  const hintEl = document.getElementById('viewHint');
  const placeholderEl = document.getElementById('photoPlaceholder');
  const phTitleEl = document.getElementById('phTitle');
  const phLinksEl = document.getElementById('phLinks');
  const neighborBarEl = document.getElementById('neighborBar');
  const neighborListEl = document.getElementById('neighborList');

  let currentSceneId = initialSceneId; // místnost, kterou ukazuje celé UI
  let pending = null; // místnost, která čeká, až se dočte právě načítané panorama
  let isDebug = false;
  const preloaded = new Set();

  // ---------- Náhradní panorama (Pannellum potřebuje platný obrázek i pro místnost bez fotky) ----------
  function createFallbackPanorama() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, '#1e293b');
    gradient.addColorStop(1, '#0f172a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1024, 512);
    return canvas.toDataURL('image/jpeg', 0.7);
  }
  const fallbackPanorama = createFallbackPanorama();

  // ---------- Šipky v panoramatu ----------
  // Šipka je tlačítko: jde na ni kliknout, dotknout se jí i vybrat klávesnicí (Tab + Enter).
  // Trasa z navigace: šipka k dalšímu kroku se obarví červeně a položí na podlahu.
  let route = [];
  function markArrow(div) {
    const i = route.indexOf(div.dataset.from);
    div.classList.toggle('is-route', i > -1 && route[i + 1] === div.dataset.to);
  }
  function setRoute(path) {
    route = path || [];
    document.querySelectorAll('#panorama .hs-arrow').forEach(markArrow);
  }

  function createArrowTooltip(div, args) {
    const label = args?.label || '';

    div.dataset.from = args.from;
    div.dataset.to = args.to;
    div.style.setProperty('--size', `${args.size || 48}px`);
    div.style.setProperty('--rot', `${args.rotation || 0}deg`);
    markArrow(div);
    div.setAttribute('role', 'button');
    div.setAttribute('tabindex', '0');
    div.setAttribute('aria-label', label ? `Přejít: ${label}` : 'Přejít do sousední místnosti');
    div.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        div.click();
      }
    });

    const icon = document.createElement('span');
    icon.className = 'hs-arrow-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 24 24" focusable="false"><path d="M12 3.5 20.5 13H15v7.5H9V13H3.5z"/></svg>';

    const text = document.createElement('span');
    text.className = 'hs-arrow-label';
    text.textContent = label;

    div.append(icon, text);
  }

  function buildHotSpots(sceneId, data) {
    if (data.hasPhoto === false) return []; // bez fotky není kde šipky ukázat, místo nich jsou tlačítka v placeholderu

    // Textové štítky (názvy učeben apod.) z pole "labels".
    const labels = (data.labels || []).map((label) => ({
      pitch: label.pitch,
      yaw: label.yaw,
      type: 'info',
      cssClass: 'hs-text',
      createTooltipFunc: (div, text) => { div.textContent = text; },
      createTooltipArgs: label.text
    }));

    const arrows = (data.hotSpots || [])
      .filter((spot) => scenes[spot.sceneId])
      .map((spot) => {
        const label = spot.text || scenes[spot.sceneId].title || spot.sceneId;
        // Po průchodu šipkou se dívej "dál po cestě" (opačně než šipka zpět); jde přepsat polem targetYaw.
        const targetYaw = Number.isFinite(spot.targetYaw) ? spot.targetYaw : arrivalYaw(scenes, sceneId, spot.sceneId);

        return {
          pitch: spot.pitch,
          yaw: spot.yaw,
          type: spot.type || 'scene',
          text: label,
          sceneId: spot.sceneId,
          cssClass: 'hs-arrow',
          createTooltipFunc: createArrowTooltip,
          createTooltipArgs: { label, from: sceneId, to: spot.sceneId, size: spot.size, rotation: spot.rotation },
          ...(targetYaw !== null && targetYaw !== undefined ? { targetYaw } : {})
        };
      });

    return [...arrows, ...labels];
  }

  // Převod formátu ze scenes.json na konfiguraci Pannellum
  const pannellumScenes = {};
  for (const [id, data] of Object.entries(scenes)) {
    const sceneView = data.view || {};
    const startView = id === initialSceneId && initialView ? initialView : {};
    pannellumScenes[id] = {
      type: 'equirectangular',
      panorama: data.hasPhoto === false ? fallbackPanorama : pickPanorama(data),
      autoLoad: true,
      yaw: startView.yaw ?? sceneView.yaw ?? 0,
      pitch: startView.pitch ?? sceneView.pitch ?? 0,
      ...(Number.isFinite(sceneView.hfov) ? { hfov: sceneView.hfov } : {}),
      ...(Number.isFinite(data.northOffset) ? { northOffset: data.northOffset } : {}),
      hotSpots: buildHotSpots(id, data)
    };
  }

  // eslint-disable-next-line no-undef
  const viewer = pannellum.viewer(containerId, {
    default: {
      firstScene: initialSceneId,
      sceneFadeDuration: 600,
      autoLoad: true,
      showControls: false,
      mouseZoom: true,
      hfov: camera.hfov ?? 100,
      minHfov: camera.minHfov ?? 50,
      maxHfov: camera.maxHfov ?? 120,
      strings: STRINGS
    },
    scenes: pannellumScenes
  });

  // ---------- Průběh načítání: zrcadlí vestavěný pruh Pannellum do naší načítací obrazovky ----------
  function observeProgress() {
    const fill = containerEl?.querySelector('.pnlm-lbar-fill');
    const bar = containerEl?.querySelector('.pnlm-lbar');
    const msg = containerEl?.querySelector('.pnlm-lmsg');
    if (!fill || !bar || typeof MutationObserver === 'undefined') return;

    const read = () => {
      const percent = parseFloat(fill.style.width);
      const known = bar.style.display !== 'none' && Number.isFinite(percent) && percent > 0;
      hooks.onProgress?.(known ? percent / 100 : null, msg?.textContent || '');
    };
    const observer = new MutationObserver(read);
    observer.observe(fill, { attributes: true, attributeFilter: ['style'] });
    observer.observe(bar, { attributes: true, attributeFilter: ['style'] });
    if (msg) observer.observe(msg, { childList: true, characterData: true, subtree: true });
  }
  observeProgress();

  // ---------- Zobrazení stavu místnosti (štítek, placeholder, tlačítka na sousedy) ----------
  function updatePlaceholder(sceneId) {
    const scene = scenes[sceneId];
    if (!placeholderEl || !scene) return;

    const missing = scene.hasPhoto === false;
    placeholderEl.classList.toggle('hidden', !missing);
    if (!missing) return;

    if (phTitleEl) phTitleEl.textContent = scene.title || sceneId;
    if (phLinksEl) {
      phLinksEl.innerHTML = '';
      for (const neighborId of scene.neighbors || []) {
        if (!scenes[neighborId]) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'primary-btn';
        btn.textContent = `Přejít: ${scenes[neighborId].title || neighborId}`;
        btn.addEventListener('click', () => navigateTo(neighborId));
        phLinksEl.appendChild(btn);
      }
    }
  }

  function renderNeighborBar(sceneId) {
    if (!neighborBarEl || !neighborListEl) return;
    const ids = (scenes[sceneId]?.neighbors || []).filter((id) => scenes[id]);

    neighborListEl.innerHTML = '';
    neighborBarEl.classList.toggle('hidden', ids.length === 0);

    for (const id of ids) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'neighbor-chip';
      btn.textContent = scenes[id].title || id;
      if (scenes[id].hasPhoto === false) btn.classList.add('no-photo');
      btn.addEventListener('click', () => navigateTo(id));
      neighborListEl.appendChild(btn);
    }
  }

  function updateRoomBadge(sceneId) {
    const scene = scenes[sceneId];
    if (!scene) return;

    updatePlaceholder(sceneId);
    renderNeighborBar(sceneId);

    if (titleEl) titleEl.textContent = scene.title || sceneId;
    if (floorEl) floorEl.textContent = floorLabel(scene.floor ?? 0);
    if (viewPanelEl) viewPanelEl.dataset.scene = sceneId;
    document.title = `${scene.title || sceneId} | Interaktivní mapa ZŠ Dubeč`;
  }

  updateRoomBadge(initialSceneId);

  // ---------- Načítání místností ----------
  // Pannellum tiše ignoruje loadScene(), když se zrovna načítá jiné panorama. Takové žádosti si proto
  // pamatujeme a provedeme po dokončení načítání (jinak by se štítek a panorama rozešly).
  function startLoad(sceneId, view) {
    if (viewer.isLoaded() === false) {
      pending = { sceneId, view };
      return;
    }
    hooks.onLoadStart?.(sceneId);
    viewer.loadScene(sceneId, view?.pitch, view?.yaw, view?.hfov);
  }

  function applyView(view) {
    if (!view || !Number.isFinite(view.yaw)) return;
    viewer.lookAt(Number.isFinite(view.pitch) ? view.pitch : viewer.getPitch(), view.yaw, undefined, 700);
  }

  function loadScene(sceneId, view) {
    if (!scenes[sceneId]) return;

    if (sceneId === currentSceneId) {
      if (view) applyView(view);
      return;
    }

    // Bez zadaného směru se dívej "dál po cestě", pokud je zpětná šipka v datech.
    let targetView = view;
    if (!targetView) {
      const yaw = arrivalYaw(scenes, currentSceneId, sceneId);
      if (yaw !== null) targetView = { yaw };
    }

    currentSceneId = sceneId;
    updateRoomBadge(sceneId);
    startLoad(sceneId, targetView);
  }

  // Přechod z UI viewer (tlačítka sousedů, placeholder): načíst a dát vědět ostatním blokům.
  function navigateTo(sceneId) {
    loadScene(sceneId);
    if (typeof onSceneChange === 'function') onSceneChange(sceneId);
  }

  function settlePending() {
    if (!pending) return false;
    const next = pending;
    pending = null;
    if (next.sceneId === viewer.getScene()) {
      applyView(next.view);
      return false;
    }
    startLoad(next.sceneId, next.view);
    return true;
  }

  // Předčítání sousedních místností do cache prohlížeče (jen na slušném připojení, jen z našeho serveru).
  function preloadNeighbors(sceneId) {
    if (preload.neighbors === false) return;
    const connection = navigator.connection;
    if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || '')) return;

    const ids = (scenes[sceneId]?.neighbors || []).filter((id) => scenes[id]?.hasPhoto !== false);
    for (const id of ids.slice(0, preload.maxNeighbors ?? 3)) {
      const url = pickPanorama(scenes[id]);
      if (!url || preloaded.has(url)) continue;
      try {
        if (new URL(url, window.location.href).origin !== window.location.origin) continue;
      } catch {
        continue;
      }
      preloaded.add(url);
      const run = () =>
        fetch(url, { priority: 'low' })
          .then((response) => (response.ok ? response.blob() : null))
          .catch(() => {});
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(run, { timeout: 3000 });
      } else {
        setTimeout(run, 400);
      }
    }
  }

  // Úvodní nápověda zmizí při prvním pohybu nebo po chvíli.
  if (containerEl && hintEl) {
    const hideHint = () => hintEl.classList.add('fade-out');
    containerEl.addEventListener('pointerdown', hideHint, { once: true });
    setTimeout(hideHint, 12000);
  }

  // Reakce na kliknutí na šipku uvnitř 360° panoramatu
  viewer.on('scenechange', (nextSceneId) => {
    if (!nextSceneId || nextSceneId === currentSceneId) return;

    currentSceneId = nextSceneId;
    updateRoomBadge(nextSceneId);
    hooks.onLoadStart?.(nextSceneId);

    if (typeof onSceneChange === 'function') {
      onSceneChange(nextSceneId);
    }
  });

  viewer.on('load', () => {
    if (settlePending()) return;
    hooks.onLoadEnd?.(viewer.getScene());
    preloadNeighbors(viewer.getScene());
  });

  // Fotka se nepodařilo načíst (špatná cesta, chyba sítě) -> placeholder. Jiné chyby (WebGL) hlásí hooks.
  viewer.on('error', (message) => {
    const text = String(message || '');
    const isFileProblem = text.includes(FILE_ERROR_MARK) || text.includes(URL_ERROR_MARK);

    if (isFileProblem && scenes[currentSceneId]) {
      scenes[currentSceneId].hasPhoto = false;
      updateRoomBadge(currentSceneId);
      hooks.onPhotoMissing?.(currentSceneId);
    } else {
      hooks.onFatalError?.(text.replace(/<[^>]*>/g, ''));
    }

    if (settlePending()) return;
    hooks.onLoadEnd?.(currentSceneId);
  });

  // ---------- Debug mód: Ctrl + Shift + D nebo ?debug=1. Klik do panoramatu zkopíruje souřadnice šipky. ----------
  function setDebug(on) {
    isDebug = Boolean(on);
    viewer.setHotSpotDebug(isDebug);
    debugBadgeEl?.classList.toggle('hidden', !isDebug);
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyD') {
      e.preventDefault();
      setDebug(!isDebug);
    }
  });

  let pointerDownAt = null;
  containerEl?.addEventListener('pointerdown', (e) => {
    pointerDownAt = { x: e.clientX, y: e.clientY };
  });
  containerEl?.addEventListener('click', async (e) => {
    if (!isDebug || e.target.closest?.('.hs-arrow')) return;
    if (pointerDownAt && Math.hypot(e.clientX - pointerDownAt.x, e.clientY - pointerDownAt.y) > 6) return; // tažení, ne klik

    const [pitch, yaw] = viewer.mouseEventToCoords(e);
    const snippet = `{ "pitch": ${round1(pitch)}, "yaw": ${round1(yaw)}, "type": "scene", "text": "", "sceneId": "" }`;
    console.info(`Souřadnice šipky: ${snippet}`);
    if (await copyText(snippet)) showToast(`Zkopírováno: pitch ${round1(pitch)}, yaw ${round1(yaw)}`);
  });

  // ---------- Celá obrazovka: celý panel (se štítkem, tlačítky a šipkami), ne jen plátno ----------
  const fullscreenSupported = Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  function toggleFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      return;
    }
    const request = viewPanelEl?.requestFullscreen || viewPanelEl?.webkitRequestFullscreen;
    if (request) {
      request.call(viewPanelEl);
    } else {
      viewer.toggleFullscreen();
    }
  }
  document.addEventListener('fullscreenchange', () => viewer.resize());

  if (fullscreenBtn) {
    if (fullscreenSupported) {
      fullscreenBtn.addEventListener('click', toggleFullscreen);
    } else {
      fullscreenBtn.classList.add('hidden'); // např. iPhone
    }
  }

  // ---------- Gyroskop (jen mobily přes https) ----------
  if (gyroBtn && viewer.isOrientationSupported()) {
    gyroBtn.classList.remove('hidden');
    gyroBtn.addEventListener('click', () => {
      if (viewer.isOrientationActive()) {
        viewer.stopOrientation();
      } else {
        viewer.startOrientation();
      }
      // Na iPhonu se napřed zobrazí dotaz na povolení, proto stav čteme se zpožděním.
      for (const delay of [200, 1500]) {
        setTimeout(() => gyroBtn.setAttribute('aria-pressed', String(viewer.isOrientationActive())), delay);
      }
    });
  }

  return {
    loadScene,
    setRoute,
    getCurrentSceneId: () => currentSceneId,
    getYaw: () => viewer.getYaw(),
    getView: () => ({ yaw: viewer.getYaw(), pitch: viewer.getPitch() }),
    setDebug,
    isLoaded: () => viewer.isLoaded()
  };
}
