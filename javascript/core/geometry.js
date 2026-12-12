//
// Úhly a směry nad daty scén.
// Yaw v Pannellum roste doprava (po směru hodin), 0 = výchozí směr fotky.
//

// Převede úhel do rozsahu (-180, 180].
export function normalizeAngle(deg) {
  const a = ((((deg + 180) % 360) + 360) % 360) - 180;
  return a === -180 ? 180 : a;
}

// Nejkratší rozdíl úhlů a - b, kladný = doprava.
export function angleDiff(a, b) {
  return normalizeAngle(a - b);
}

function numberOrNull(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// Šipka v místnosti fromId, která vede do místnosti toId.
export function findHotSpot(scenes, fromId, toId) {
  return (scenes[fromId]?.hotSpots || []).find((spot) => spot.sceneId === toId) || null;
}

/**
 * Kam se člověk dívá po příchodu z fromId do toId: opačně, než je šipka zpět.
 * Vrací yaw v místnosti toId, nebo null, když zpětná šipka neexistuje.
 */
export function arrivalYaw(scenes, fromId, toId) {
  const back = findHotSpot(scenes, toId, fromId);
  const yaw = numberOrNull(back?.yaw);
  return yaw === null ? null : normalizeAngle(yaw + 180);
}

/**
 * Úhel odbočky v místnosti curId, když člověk přišel z prevId a pokračuje do nextId.
 * Kladný = doprava, záporný = doleva, null = z dat to nejde určit.
 */
export function turnAngle(scenes, prevId, curId, nextId) {
  const facing = arrivalYaw(scenes, prevId, curId);
  const out = numberOrNull(findHotSpot(scenes, curId, nextId)?.yaw);
  if (facing === null || out === null) return null;
  return angleDiff(out, facing);
}

// Úhel odbočky -> slovní popis (česky).
export function describeTurn(delta) {
  const abs = Math.abs(delta);
  const side = delta > 0 ? 'doprava' : 'doleva';
  if (abs <= 25) return { kind: 'straight', text: 'Pokračujte rovně' };
  if (abs <= 65) return { kind: 'slight', text: `Jděte mírně ${side}` };
  if (abs <= 135) return { kind: 'turn', text: `Odbočte ${side}` };
  return { kind: 'back', text: 'Otočte se zpět a jděte' };
}

/**
 * Směr z bodu a do bodu b na mapě ve stupních po směru hodin od "nahoru".
 * Souřadnice jsou v procentech; aspect = šířka / výška mapy (procenta se jinak natahují).
 */
export function bearingOnMap(a, b, aspect = 1) {
  const dx = (b.x - a.x) * aspect;
  const dy = b.y - a.y; // y roste dolů
  return normalizeAngle((Math.atan2(dx, -dy) * 180) / Math.PI);
}

// Kruhový průměr úhlů (aby se 359° a 1° zprůměrovalo na 0°, ne na 180°).
export function circularMean(angles) {
  let sin = 0;
  let cos = 0;
  for (const angle of angles) {
    sin += Math.sin((angle * Math.PI) / 180);
    cos += Math.cos((angle * Math.PI) / 180);
  }
  return normalizeAngle((Math.atan2(sin, cos) * 180) / Math.PI);
}

/**
 * O kolik je třeba otočit yaw panoramatu, aby ukazoval správně na 2D mapě.
 * Přednost má ruční pole scene.mapRotation, jinak se odvodí ze šipek:
 * šipka s yaw Y vede k sousedovi, který je na mapě ve směru B, takže offset = B - Y.
 * Vrací null, pokud se offset nedá určit.
 */
export function sceneMapRotation(scenes, sceneId, aspect = 1) {
  const scene = scenes[sceneId];
  if (!scene) return null;

  const manual = numberOrNull(scene.mapRotation);
  if (manual !== null) return manual;
  if (!scene.mapCoords) return null;

  const offsets = [];
  for (const spot of scene.hotSpots || []) {
    const target = scenes[spot.sceneId];
    const yaw = numberOrNull(spot.yaw);
    if (!target?.mapCoords || yaw === null) continue;
    if ((target.floor ?? 0) !== (scene.floor ?? 0)) continue;
    if (target.mapCoords.x === scene.mapCoords.x && target.mapCoords.y === scene.mapCoords.y) continue;
    offsets.push(bearingOnMap(scene.mapCoords, target.mapCoords, aspect) - yaw);
  }

  return offsets.length > 0 ? circularMean(offsets) : null;
}
