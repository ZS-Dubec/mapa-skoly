
[12.12. 2026]
## Panorama a šipky
- Panoramata fungují z lokálních souborů (`assets/photos/`), šipky v panoramatu jsou vidět (opravené CSS) a vedou na dveře, jdou ovládat i klávesnicí.
- Načítací obrazovka uprostřed pohledu s animací a pruhem průběhu; při přechodu mezi místnostmi se ukáže jen když načítání trvá.
- Placeholder pro chybějící fotku (s tlačítky na sousední místnosti), kontrola existence fotek, lišta „Odtud dál“.
- Textové kroky trasy s tlačítky „Další krok“ a „Zpět“, odkaz na místo včetně směru pohledu (`?yaw=&pitch=`).
- Opravy: rychlé klikání mezi místnostmi už nerozjede panorama a štítek, kotvy (#napoveda) nepřepínají místnost, mapa drží poměr stran půdorysu, celá obrazovka zachová štítek i šipky.
- Našeptávač s klávesnicí, tmavý režim, větší tlačítka na dotyku, úvodní průvodce, předčítání sousedních místností.
- Nástroje: `tools/check-data.mjs` + GitHub Actions, `tools/optimize-photos.py` (WebP), `tools/make-test-panoramas.py`.

[9.12. 2026]
## Oprava načítání: soubor `navigation.jd` přejmenován na `navigation.js`, opravena cesta k `scenes.json`.
## Oprava cesty k faviconu.
## Přidána kontrola existence fotek (`core/photos.js`) a placeholder „Fotka zatím chybí“ včetně odkazů na sousední místnosti.
## Šipky v panoramatu mají vlastní vzhled; místnosti bez fotky jsou na 2D mapě označené.
## Přidána testovací místnost bez fotky, kredity třetích stran, aktualizované README.

[13.11. 2026]
## Přidání hlavní struktury projektu, např.: index.html + přidání faviconu.

[11.11. 2026]
## Přidání README.md, Patchnote.md, Devlog.md a struktury .json.

[11.11. 2026]
## Začátek projektu: 5. listopadu 2026 v 10:41:53.
