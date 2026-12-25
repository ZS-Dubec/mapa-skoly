import { createRouter } from './core/router.js';
import { findShortestPath } from './core/bfs.js';
import { checkPhotos } from './core/photos.js';
import { validateScenes, logValidation } from './core/validate.js';
import { copyText } from './core/clipboard.js';
import { createViewer } from './window/viewer.js';
import { createMap2D } from './window/map2d.js';
import { createNavigation } from './window/navigation.js';
import { createLoadingOverlay } from './window/loading.js';
import { createTutorial } from './window/tutorial.js';
import { showToast } from './window/toast.js';

const SCENES_URL = 'assets/data/scenes/scenes.json';
const CONFIG_URL = 'assets/data/config.json';
const WATCHDOG_MS = 30000;

const loading = createLoadingOverlay();

async function loadJson(url, fallback) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (err) {
    if (fallback !== undefined) {
      console.warn(`Nepodařilo se načíst ${url}, používám výchozí hodnoty:`, err);
      return fallback;
    }
    throw err;
  }
}

// Rychlý výběr z config.json. Zobrazí jen místa, která existují (jinak prvních pár místností).
function renderQuickLinks(scenes, config) {
  const container = document.getElementById('quickLinks');
  if (!container) return;
  let links = (config.quickLinks || []).filter((link) => scenes[link.id]);
  if (links.length === 0) {
    links = Object.keys(scenes).slice(0, 6).map((id) => ({ id, label: scenes[id].title || id }));
  }
  container.innerHTML = '';
  for (const link of links) {
    const a = document.createElement('a');
    a.className = 'chip';
    a.href = `#${encodeURIComponent(link.id)}`;
    a.textContent = link.label || scenes[link.id].title || link.id;
    container.appendChild(a);
  }
}

async function initApp() {
  if (typeof window.pannellum === 'undefined') {
    loading.error('Nepodařilo se načíst 360° prohlížeč', 'Knihovna Pannellum se stahuje z internetu (jsDelivr). Zkontrolujte připojení a stránku načtěte znovu.');
    return;
  }

  let scenes;
  let config;
  try {
    loading.update(undefined, 'Načítám data školy…');
    scenes = await loadJson(SCENES_URL);
    config = await loadJson(CONFIG_URL, {});
  } catch (err) {
    console.error(`Nepodařilo se načíst ${SCENES_URL}:`, err);
    loading.error('Data školy se nepodařilo načíst', `Soubor ${SCENES_URL} chybí nebo je poškozený.`);
    return;
  }

  const sceneIds = Object.keys(scenes);
  if (sceneIds.length === 0) {
    loading.error('Žádné místnosti k zobrazení', 'Soubor scenes.json je prázdný.', { retry: false });
    return;
  }

  logValidation(validateScenes(scenes));
  renderQuickLinks(scenes, config);

  loading.update(undefined, 'Kontroluji fotky…');
  await checkPhotos(scenes); // doplní scene.hasPhoto

  const defaultSceneId = [config.defaultScene, 'pred_skolou', 'chodba_vstup'].find((id) => id && scenes[id]) || sceneIds[0];
  const router = createRouter({ scenes, defaultSceneId, onRouteChange: handleRouteChange });
  const initialState = router.getInitialState();

  let viewer;
  let map2d;
  let navigation;
  let firstLoadDone = false;
  const tutorial = createTutorial();

  // Jediné místo, které přepne místnost ve všech blocích (mapa, navigace, adresa, 360°).
  function goToScene(sceneId) {
    viewer.loadScene(sceneId);
    router.setCurrentScene(sceneId);
    map2d.setActiveScene(sceneId);
    navigation.syncCurrentLocation(sceneId);
  }

  function showRoute(startId, targetId) {
    const path = findShortestPath(scenes, startId, targetId);
    map2d.setRoute(path);
    viewer.setRoute(path);
    navigation.displayRoute(startId, targetId, path);
  }

  // Zpět/Vpřed v prohlížeči a odkazy typu #jidelna
  function handleRouteChange({ sceneId, startId, targetId, view }) {
    viewer.loadScene(sceneId, view || undefined);
    map2d.setActiveScene(sceneId);
    navigation.syncCurrentLocation(sceneId);
    if (startId && targetId) {
      showRoute(startId, targetId);
    } else {
      map2d.setRoute([]);
      viewer.setRoute([]);
      navigation.hideRoute();
    }
  }

  viewer = createViewer({
    containerId: 'panorama',
    scenes,
    initialSceneId: initialState.sceneId,
    initialView: initialState.view,
    camera: config.camera,
    preload: config.preload,
    hooks: {
      onLoadStart: (id) => loading.sceneStart(`Načítám: ${scenes[id]?.title || id}`),
      onProgress: (fraction, text) => loading.progress(fraction, text),
      onLoadEnd: () => {
        loading.done();
        if (!firstLoadDone) {
          firstLoadDone = true;
          clearTimeout(watchdog);
          setTimeout(() => tutorial.openIfFirstVisit(), 900);
        }
      },
      onPhotoMissing: () => map2d.refresh(),
      onFatalError: (message) => loading.error('Panorama nelze zobrazit', message, { retry: false })
    },
    onSceneChange: (sceneId) => {
      router.setCurrentScene(sceneId);
      map2d.setActiveScene(sceneId);
      navigation.syncCurrentLocation(sceneId);
    }
  });

  map2d = createMap2D({ scenes, initialSceneId: initialState.sceneId, onSelectScene: goToScene });

  navigation = createNavigation({
    scenes,
    initialSceneId: initialState.sceneId,
    onRequestRoute: (startId, targetId) => {
      router.setRouteParams(startId, targetId);
      showRoute(startId, targetId);
      goToScene(startId);
    },
    onClearRoute: () => {
      router.setRouteParams(null, null);
      map2d.setRoute([]);
      viewer.setRoute([]);
    },
    onGoToScene: goToScene,
    getShareUrl: () => router.getShareableUrl()
  });

  if (initialState.startId && initialState.targetId) {
    showRoute(initialState.startId, initialState.targetId);
    navigation.syncCurrentLocation(initialState.sceneId);
  }

  document.getElementById('btnSharePlace')?.addEventListener('click', async () => {
    const url = router.getShareableUrl({ view: viewer.getView() });
    if (await copyText(url)) showToast('Odkaz na toto místo je zkopírován');
    else window.prompt('Zkopírujte odkaz na toto místo:', url);
  });

  if (new URLSearchParams(window.location.search).get('debug') === '1') viewer.setDebug(true);

  // Aby se načítání nikdy nezacyklilo bez vysvětlení.
  const watchdog = setTimeout(() => {
    if (!firstLoadDone) loading.error('Načítání trvá neobvykle dlouho', 'Zkontrolujte připojení a zkuste to znovu.');
  }, WATCHDOG_MS);

  window.mapaSkoly = { scenes, config, viewer, map2d, navigation, router }; // pomůcka pro ladění v konzoli
}

initApp().catch((err) => {
  console.error(err);
  loading.error('Aplikace se nespustila', 'Něco se pokazilo. Zkuste stránku načíst znovu.');
});
