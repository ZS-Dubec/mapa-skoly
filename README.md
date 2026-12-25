# Interaktivní mapa ZŠ Dubeč

Školní projekt: interaktivní mapa školy Starobudečská 413 s 360° panoramaty, 2D půdorysem a navigací mezi místnostmi.

🔗 **Živá verze:** https://zs-dubec.github.io/mapa-skoly/

**Autoři:** Filip Vukadinović a Ondřej Tvrdík

## Funkce
- 360° panoramata místností, přechod mezi nimi šipkami
- Placeholder „Fotka zatím chybí“ u místností bez fotky
- 2D půdorys s přepínáním pater
- Navigace Odkud → Kam s vykreslením nejkratší trasy (BFS)
- Sdílení trasy odkazem

## Struktura
| Cesta | Obsah |
|---|---|
| `index.html` | Hlavní stránka |
| `css/style.css` | Styly |
| `javascript/main.js` | Vstupní bod, propojení bloků |
| `javascript/core/` | `bfs.js` (hledání trasy), `router.js` (URL), `photos.js` (kontrola fotek) |
| `javascript/window/` | `viewer.js` (360°), `map2d.js` (půdorys), `navigation.js` (navigace) |
| `assets/data/scenes/scenes.json` | Data místností (viz `JSON_schema.md`) |
| `assets/photos/` | Panoramata (`.jpg`) |
| `assets/map/` | Půdorysy pater (`floor_0.png`, …) |

## Jak přidat místnost
1. Nafoťte panorama a uložte ho do `assets/photos/`.
2. Přidejte místnost do `assets/data/scenes/scenes.json` (název, patro, cesta k fotce, souřadnice na mapě, sousedé, šipky).
3. Pokud fotka chybí, mapa automaticky zobrazí placeholder.

## Spuštění lokálně
Projekt používá ES moduly, nejde otevřít přímo ze souboru. Spusťte lokální server, např. `python -m http.server`, a otevřete `http://localhost:8000`.

## Kredity
- [Pannellum](https://pannellum.org/): 360° prohlížeč panoramat, licence MIT
- [jsDelivr](https://www.jsdelivr.com/): CDN pro načítání knihovny
- Testovací panoramata: pannellum.org (jen dočasně, před nasazením nahradit vlastními)

## Licence
*(doplnit)*


## Novinky ve struktuře (12. 12. 2026)

- `javascript/core/`: `photos.js` (kontrola fotek), `validate.js` (kontrola dat), `geometry.js` + `steps.js` (směry a textové kroky), `format.js`, `clipboard.js`
- `javascript/window/`: `loading.js` (načítací obrazovka), `tutorial.js`, `toast.js`
- `assets/data/config.json`: výchozí místnost, rychlý výběr, nastavení kamery (nahrazuje prázdné `camera_config.json` a `window.js`)
- `tools/`: `check-data.mjs` (`npm run check`), `optimize-photos.py`, `make-test-panoramas.py`
- Ladění: `?debug=1`, v konzoli objekt `window.mapaSkoly`
