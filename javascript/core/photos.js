//
// Zjistí, které místnosti mají nahranou fotku (panorama).
// Výsledek zapíše do scény jako scene.hasPhoto = true / false.
// Volitelně ověří i zmenšenou verzi pro mobily (scene.panoramaMobile).
//

const CHECK_TIMEOUT_MS = 4000;
const CONCURRENCY = 12;

async function photoExists(url) {
  if (!url) return false;

  let absolute;
  try {
    absolute = new URL(url, window.location.href);
  } catch {
    return false;
  }

  // Fotky na cizích serverech neověřujeme (CORS), předpokládáme, že existují.
  // Případnou chybu zachytí viewer.js a zobrazí placeholder.
  if (absolute.origin !== window.location.origin) return true;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    let response = await fetch(absolute, { method: 'HEAD', cache: 'no-cache', signal: controller.signal });
    if (response.status === 405 || response.status === 501) {
      // Server neumí HEAD: stačí hlavičky, tělo (celé panorama) se nestahuje.
      response = await fetch(absolute, { method: 'GET', cache: 'no-cache', signal: controller.signal });
      controller.abort();
    }
    return response.ok;
  } catch {
    // Síťová chyba nebo časový limit: neříkáme, že fotka chybí. Rozhodne samotné načtení panoramatu.
    return true;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkPhotos(scenes) {
  const jobs = Object.values(scenes).map((scene) => async () => {
    scene.hasPhoto = await photoExists(scene.panorama);

    if (scene.panoramaMobile && !(await photoExists(scene.panoramaMobile))) {
      console.warn(`Mobilní verze fotky chybí, použije se původní: ${scene.panoramaMobile}`);
      delete scene.panoramaMobile;
    }
  });

  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const job = jobs[next++];
      await job();
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker));
}

// Vybere velikost fotky: menší (panoramaMobile) pro malé displeje a úsporný režim dat.
export function pickPanorama(scene) {
  const smallScreen = window.matchMedia?.('(max-width: 768px)').matches === true;
  const saveData = navigator.connection?.saveData === true;
  if (scene.panoramaMobile && (smallScreen || saveData)) return scene.panoramaMobile;
  return scene.panorama;
}
