//
// Textové kroky trasy ("Odbočte doprava k: Učebna"). Směry se počítají ze šipek v scenes.json.
//

import { describeTurn, turnAngle } from './geometry.js';
import { floorLabel } from './format.js';

/**
 * path = pole id místností z BFS. Vrací pole kroků {sceneId, nextId, kind, text}.
 * Krok i popisuje, co dělat v místnosti path[i]; poslední krok je příchod do cíle.
 */
export function buildRouteSteps(scenes, path) {
  if (!Array.isArray(path) || path.length === 0) return [];

  const title = (id) => scenes[id]?.title || id;
  const steps = [];

  for (let i = 0; i < path.length; i++) {
    const id = path[i];

    if (i === path.length - 1) {
      steps.push({ sceneId: id, nextId: null, kind: 'arrive', text: `Jste v cíli: ${title(id)}.` });
      break;
    }

    const nextId = path[i + 1];
    const floorFrom = scenes[id]?.floor ?? 0;
    const floorTo = scenes[nextId]?.floor ?? 0;

    if (floorTo !== floorFrom) {
      const direction = floorTo > floorFrom ? 'Jděte nahoru' : 'Jděte dolů';
      steps.push({
        sceneId: id,
        nextId,
        kind: 'floor',
        text: `${direction} do patra „${floorLabel(floorTo)}“: ${title(nextId)}.`
      });
      continue;
    }

    const delta = i > 0 ? turnAngle(scenes, path[i - 1], id, nextId) : null;
    if (delta === null) {
      steps.push({ sceneId: id, nextId, kind: 'walk', text: `Pokračujte k: ${title(nextId)}.` });
    } else {
      const turn = describeTurn(delta);
      steps.push({ sceneId: id, nextId, kind: turn.kind, text: `${turn.text} k: ${title(nextId)}.` });
    }
  }

  return steps;
}
