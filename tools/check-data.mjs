// Kontrola dat: node tools/check-data.mjs  (spouští i GitHub Actions). Chyby = exit 1, upozornění jen vypíše.
import { readFileSync, existsSync } from 'node:fs';
import { validateScenes } from '../javascript/core/validate.js';

const scenes = JSON.parse(readFileSync(new URL('../assets/data/scenes/scenes.json', import.meta.url), 'utf8'));
const { errors, warnings } = validateScenes(scenes);
for (const [id, s] of Object.entries(scenes)) {
  for (const key of ['panorama', 'panoramaMobile']) {
    if (s[key] && !s[key].startsWith('http') && !existsSync(new URL('../' + s[key], import.meta.url))) {
      warnings.push(`${id}: soubor "${s[key]}" neexistuje (zobrazí se placeholder)`);
    }
  }
}
errors.forEach((e) => console.error('CHYBA:', e));
warnings.forEach((w) => console.warn('Upozornění:', w));
console.log(`Místností: ${Object.keys(scenes).length}, chyb: ${errors.length}, upozornění: ${warnings.length}`);
process.exit(errors.length ? 1 : 0);
