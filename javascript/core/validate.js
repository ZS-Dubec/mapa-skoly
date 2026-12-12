//
// Kontrola dat ve scenes.json. Nic neopravuje, jen hlásí chyby (errors) a upozornění (warnings).
// Používá ho prohlížeč (výpis do konzole) i tools/check-data.mjs (GitHub Actions).
//

export function validateScenes(scenes) {
  const errors = [];
  const warnings = [];
  const ids = Object.keys(scenes);

  for (const id of ids) {
    const scene = scenes[id];

    if (!/^[a-z0-9_]+$/.test(id)) warnings.push(`${id}: id by mělo obsahovat jen malá písmena a-z, číslice a _`);
    if (typeof scene.title !== 'string' || !scene.title.trim()) errors.push(`${id}: chybí "title"`);
    if (!Number.isFinite(scene.floor)) errors.push(`${id}: "floor" musí být číslo`);

    if (typeof scene.panorama !== 'string' || !scene.panorama) {
      errors.push(`${id}: chybí "panorama" (cesta k fotce)`);
    } else if (scene.panorama.startsWith('/')) {
      errors.push(`${id}: "panorama" nesmí začínat "/" (na GitHub Pages by cesta nefungovala), použijte např. assets/photos/x.jpg`);
    }

    const coords = scene.mapCoords;
    if (!coords || !Number.isFinite(coords.x) || !Number.isFinite(coords.y)) {
      errors.push(`${id}: "mapCoords" musí mít číselné x a y`);
    } else if (coords.x < 0 || coords.x > 100 || coords.y < 0 || coords.y > 100) {
      errors.push(`${id}: "mapCoords" musí být v procentech 0 až 100`);
    }

    if (!Array.isArray(scene.neighbors)) {
      errors.push(`${id}: "neighbors" musí být pole`);
      continue;
    }

    for (const neighborId of scene.neighbors) {
      if (!scenes[neighborId]) {
        errors.push(`${id}: soused "${neighborId}" neexistuje`);
      } else if (!(scenes[neighborId].neighbors || []).includes(id)) {
        warnings.push(`${id}: soused "${neighborId}" nemá zpětné spojení`);
      }
    }

    const arrowTargets = new Set();
    for (const spot of scene.hotSpots || []) {
      if (!scenes[spot.sceneId]) {
        errors.push(`${id}: šipka vede na neexistující místnost "${spot.sceneId}"`);
        continue;
      }
      arrowTargets.add(spot.sceneId);
      if (!Number.isFinite(spot.yaw) || !Number.isFinite(spot.pitch)) {
        errors.push(`${id}: šipka do "${spot.sceneId}" musí mít číselné "yaw" a "pitch"`);
      }
      if (!scene.neighbors.includes(spot.sceneId)) {
        warnings.push(`${id}: šipka vede do "${spot.sceneId}", ale není v "neighbors" (trasa tudy nepovede)`);
      }
    }

    for (const neighborId of scene.neighbors) {
      if (scenes[neighborId] && !arrowTargets.has(neighborId)) {
        warnings.push(`${id}: soused "${neighborId}" nemá v panoramatu šipku`);
      }
    }
  }

  // Místnosti, do kterých se nedá dojít z první místnosti (graf není souvislý).
  if (ids.length > 1) {
    const seen = new Set([ids[0]]);
    const queue = [ids[0]];
    while (queue.length > 0) {
      for (const next of scenes[queue.shift()].neighbors || []) {
        if (scenes[next] && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    const unreachable = ids.filter((id) => !seen.has(id));
    if (unreachable.length > 0) warnings.push(`nedostupné z "${ids[0]}": ${unreachable.join(', ')}`);
  }

  return { errors, warnings };
}

export function logValidation({ errors, warnings }) {
  if (errors.length > 0) console.error(`scenes.json: ${errors.length} chyb\n- ${errors.join('\n- ')}`);
  if (warnings.length > 0) console.warn(`scenes.json: ${warnings.length} upozornění\n- ${warnings.join('\n- ')}`);
}
