## Co se chystáme přidat, a taky jako note pro dev, abychom nezapomněli.

### Další na řadě
- [ ] Nahrát vlastní panoramata do `assets/photos/` a smazat testovací z pannellum.org
- [ ] Nahrát půdorysy do `assets/map/` (`floor_0.png`, …)
- [ ] Skutečné místnosti ve `scenes.json` (ID jako v rychlém výběru: `pred_skolou`, `chodba_vstup`, `jidelna`, `telocvicna`)
- [ ] Vyplnit `config.json`, `camera_config.json` a `window.js` (zatím prázdné), nebo je smazat
- [ ] Schovat nebo zrušit „Načítání…“ po načtení, progress bar
- [ ] Doplnit licenci projektu

### Později
- [ ] Textové kroky trasy a tlačítko „Další krok“
- [ ] Panoramata do WebP, lazy loading sousedních místností
- [ ] Rychlý výběr generovat ze `scenes.json`
- [ ] Směr pohledu v URL, minimapa se směrem pohledu
- [ ] Mobil: gyroskop, větší tlačítka
- [ ] Přístupnost a tmavý režim
- [ ] Bezbariérová trasa, offline režim (PWA)


## Stav k 12. 12. 2026
- [x] Kontrola fotek + placeholder, šipky, načítací obrazovka, textové kroky, „Další krok“, sdílení místa, kredity, tmavý režim, průvodce, CI kontrola dat
- [ ] Nahrát skutečné fotky (`tools/optimize-photos.py`), smazat testovací scény a `test_*.jpg`
- [ ] Nahrát půdorysy `assets/map/floor_0.png` (do té doby záložní náčrt)
- [ ] Nastavit `yaw`/`pitch` šipek u každé místnosti (debug mód)
- [ ] Zvolit licenci projektu (README) a před zveřejněním fotek ověřit souhlas školy a že na nich nejsou lidé
- [ ] Později: minimapa se směrem pohledu, bezbariérová trasa, PWA/offline
