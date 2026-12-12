# JSON struktura pro 360° prohlídku ZŠ Dubeč

## Schválená struktura JSON (`assets/data/scenes.json`)

```json
{
  "chodba_vstup": {
    "title": "Hlavní vchod",
    "floor": 0,
    "panorama": "assets/photos/chodba_vstup.jpg",
    "mapCoords": {
      "x": 25.5,
      "y": 60.0
    },
    "neighbors": [
      "jidelna",
      "chodba_1p"
    ],
    "hotSpots": [
      {
        "pitch": -2.5,
        "yaw": 85.0,
        "type": "scene",
        "text": "Vstoupit do jídelny",
        "sceneId": "jidelna"
      }
    ]
  },}
```

---

## Přehled polí a jejich funkce

| Pole | Typ | Povinné | Účel a funkce |
| :--- | :--- | :--- | :--- |
| **Klíč objektu** (např. `chodba_vstup`) | `String` | **Ano** | Unikátní identifikátor místnosti pro URL Hash (`/#chodba_vstup`) a pro propojování v navigaci. |
| **`title`** | `String` | **Ano** | Název místnosti zobrazený uživateli v hlavičce prohlížeče a ve vyhledávání. |
| **`floor`** | `Number` | **Ano** | Číslo patra (`0` = přízemí, `1` = 1. patro). Nutné pro automatické přepínání správného podkladu 2D mapy. |
| **`panorama`** | `String` | **Ano** | Přímá relativní cesta ke zkomprimovanému 360° obrázku. |
| **`mapCoords`** | `Object` | **Ano** | Souřadnice `x` a `y` v procentech ($0–100\%$) pro umístění bodu na 2D mapě. |
| **`neighbors`** | `Array[String]` | **Ano** | Seznam klíčů sousedních místností. Vstupní data pro BFS algoritmus vyhledávání trasy. |
| **`hotSpots`** | `Array[Object]` | Ne | Pole šipek pro Pannellum.js. Obsahuje úhly (`pitch`, `yaw`), popisek a cílovou místnost (`sceneId`). |

## Volitelná pole (nepovinná)

| Pole | Význam |
| :--- | :--- |
| `panoramaMobile` | Menší verze fotky (např. 2048 px) pro telefony a úsporný režim dat. Vyrobí ji `tools/optimize-photos.py` |
| `view` | Výchozí pohled po načtení: `{ "yaw": 0, "pitch": 0, "hfov": 100 }` |
| `northOffset` | Natočení fotky vůči severu ve stupních (pro Pannellum) |
| `hotSpots[].targetYaw` | Kam se dívat po průchodu šipkou. Bez něj se dívá „dál po cestě“ (opačně než zpětná šipka v cílové místnosti) |

Tip: souřadnice šipky zjistíte v debug módu (`?debug=1` nebo `Ctrl + Shift + D`): klik do panoramatu zkopíruje hotový záznam `{ "pitch", "yaw", ... }`.
