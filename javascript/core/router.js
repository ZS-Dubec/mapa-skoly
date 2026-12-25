//
// Správa URL pro GitHub Pages:
//   #mistnost                  která místnost se zobrazuje
//   ?start=X&target=Y          sdílená trasa
//   ?yaw=120&pitch=-5          směr pohledu (jen u odkazu "Sdílet místo")
//

import { normalizeAngle } from './geometry.js';
import { round1 } from './format.js';

export function createRouter({ scenes, defaultSceneId, onRouteChange }) {
  let lastState = {
    sceneId: null,
    startId: null,
    targetId: null
  };

  function safeDecode(text) {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  }

  // Směr pohledu z odkazu. Bez ?yaw= se nepoužije vůbec.
  function parseView(url) {
    if (!url.searchParams.has('yaw')) return null;
    const yaw = Number(url.searchParams.get('yaw'));
    if (!Number.isFinite(yaw)) return null;
    const pitch = Number(url.searchParams.get('pitch'));
    return {
      yaw: normalizeAngle(yaw),
      pitch: Number.isFinite(pitch) ? Math.max(-90, Math.min(90, pitch)) : 0
    };
  }

  // Přečte a ověří aktuální stav z adresního řádku proti scenes.json.
  function parseCurrentUrl() {
    const url = new URL(window.location.href);
    const rawHash = safeDecode(url.hash.replace(/^#/, ''));
    const rawStart = url.searchParams.get('start');
    const rawTarget = url.searchParams.get('target');

    const startId = rawStart && scenes[rawStart] ? rawStart : null;
    const targetId = rawTarget && scenes[rawTarget] ? rawTarget : null;

    // Priorita: 1. #hash s existující místností, 2. kotva na stránce (#napoveda): místnost se nemění,
    // 3. ?start= parametr, 4. výchozí pohled.
    let sceneId = defaultSceneId;
    if (rawHash && scenes[rawHash]) {
      sceneId = rawHash;
    } else if (rawHash && lastState.sceneId) {
      sceneId = lastState.sceneId;
    } else if (startId) {
      sceneId = startId;
    }

    return { sceneId, startId, targetId, view: parseView(url) };
  }

  function writeUrl(url, replace) {
    if (!replace && url.href === window.location.href) return; // žádné duplicitní záznamy v historii
    if (replace) {
      window.history.replaceState(null, '', url);
    } else {
      window.history.pushState(null, '', url);
    }
  }

  // Zapíše aktuální místnost do #hash (zachová ?start= a ?target=).
  function setCurrentScene(sceneId, { replace = false } = {}) {
    if (!scenes[sceneId]) return;

    const url = new URL(window.location.href);
    url.hash = `#${encodeURIComponent(sceneId)}`;
    if (!replace) {
      // Směr pohledu z odkazu platí jen pro první místnost.
      url.searchParams.delete('yaw');
      url.searchParams.delete('pitch');
    }

    lastState = { ...lastState, sceneId };
    writeUrl(url, replace);
  }

  // Zapíše nebo vymaže parametry trasy (?start=X&target=Y) a zachová #hash.
  function setRouteParams(startId, targetId) {
    const url = new URL(window.location.href);

    if (startId && targetId && scenes[startId] && scenes[targetId]) {
      url.searchParams.set('start', startId);
      url.searchParams.set('target', targetId);
      lastState = { ...lastState, startId, targetId };
    } else {
      url.searchParams.delete('start');
      url.searchParams.delete('target');
      lastState = { ...lastState, startId: null, targetId: null };
    }

    writeUrl(url, false);
  }

  // Odkaz ke sdílení. Hash se skládá ze stavu, ne z adresního řádku (tam může být kotva #napoveda).
  function getShareableUrl({ view = null } = {}) {
    const url = new URL(window.location.href);
    url.hash = `#${encodeURIComponent(lastState.sceneId || defaultSceneId)}`;
    url.searchParams.delete('yaw');
    url.searchParams.delete('pitch');
    if (view && Number.isFinite(view.yaw)) {
      url.searchParams.set('yaw', String(round1(normalizeAngle(view.yaw))));
      url.searchParams.set('pitch', String(round1(Number.isFinite(view.pitch) ? view.pitch : 0)));
    }
    return url.toString();
  }

  // Zpět/Vpřed v prohlížeči + odkazy na místa např.: <a href="#jidelna">.
  function handleBrowserNavigation() {
    const nextState = parseCurrentUrl();

    const isUnchanged =
      nextState.sceneId === lastState.sceneId &&
      nextState.startId === lastState.startId &&
      nextState.targetId === lastState.targetId;

    if (isUnchanged) return;

    lastState = { sceneId: nextState.sceneId, startId: nextState.startId, targetId: nextState.targetId };
    if (typeof onRouteChange === 'function') {
      onRouteChange(nextState);
    }
  }

  // Inicializace při prvním načtení stránky
  const initialState = parseCurrentUrl();
  setCurrentScene(initialState.sceneId, { replace: true });
  lastState = {
    sceneId: initialState.sceneId,
    startId: initialState.startId,
    targetId: initialState.targetId
  };

  window.addEventListener('popstate', handleBrowserNavigation);
  window.addEventListener('hashchange', handleBrowserNavigation);

  return {
    getInitialState: () => initialState,
    setCurrentScene,
    setRouteParams,
    getShareableUrl
  };
}
