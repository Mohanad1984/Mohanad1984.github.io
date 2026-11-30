# Vertrag: Mathe-Demos dreisprachig (Deutsch, Englisch, Arabisch)

Auftrag des Nutzers (30.11.2026): Jede Mathe-Demo braucht eine Erklärung auf Arabisch und Englisch und
einen Sprachknopf, der **die ganze Seite** umstellt, nicht nur die Erklärung. Kommt man von der arabischen
Portfolio-Seite, öffnet die Demo arabisch, von der englischen englisch, von der deutschen deutsch.

Dieser Ordner enthält die Referenzdateien, die in jedem Demo-Projekt gleich sind:

- `i18n.js`  → unverändert als `js/i18n.js` ins Projekt kopieren.
- `i18n.css` → Inhalt ans Ende der `css/style.css` des Projekts anhängen.

## 1. Verhalten (für alle Demos gleich)

1. Sprachen `de` (Standard), `en`, `ar`. Reihenfolge beim Laden: `?lang=` in der Adresse, dann
   `localStorage["mathdemos.lang"]`, dann `de`.
2. Umschalter `DE | EN | AR` in der Kopfzeile neben dem Design-Knopf: `<div data-lang-switch></div>`.
   Ein Klick stellt sofort alles um, **ohne Neuladen** und ohne den Zustand der Simulation zu verlieren.
3. `<html lang>` und `<html dir>` folgen der Sprache (`ar` → `rtl`). Titel und Meta-Beschreibung ebenfalls
   (Schlüssel `doc.title`, `doc.description`).
4. Es bleibt **kein** deutscher Text stehen, wenn Englisch oder Arabisch gewählt ist: Überschriften, Knöpfe,
   Feldnamen, Tooltips (`title`), `aria-label`, Platzhalter, Optionen in `<select>`, Vorlagen-/Preset-Namen,
   Statuszeilen, HUD-Texte, Fehlermeldungen, Texte auf dem Canvas, Fußzeile, Abschnitt „Über“.
5. Zahlen bleiben in westlichen Ziffern (0–9), auch auf Arabisch. Formeln, Variablennamen, Code,
   Tastenkürzel und Eigennamen (Boids, Quadtree, Gray-Scott, Barnes-Hut, Voronoi …) bleiben lateinisch und
   stehen in einem Element mit `class="ltr"` oder `class="formula"`.
6. Dateien müssen weiter per Doppelklick (`file://`) laufen: kein `fetch`, keine Module, keine Abhängigkeiten.

## 2. Umsetzung

- Wörterbuch in **einer** Datei `js/lang.js`:

  ```js
  (function (root) {
    'use strict';
    var DICT = { de: { 'doc.title': '…', … }, en: { … }, ar: { … } };
    if (root.I18n) root.I18n.register(DICT);
    if (typeof module !== 'undefined' && module.exports) module.exports = DICT;
  }(typeof window !== 'undefined' ? window : globalThis));
  ```

- Reihenfolge der Skripte in `index.html`: `js/i18n.js`, `js/lang.js`, dann die bisherigen Skripte.
  `I18n.init()` wird **einmal** aufgerufen, bevor die Anwendung ihre ersten Texte setzt (am Anfang von
  `app.js` bzw. der Startfunktion).
- Feste Texte im HTML bekommen `data-i18n`, `data-i18n-html` oder `data-i18n-attr` (siehe Kopf von
  `i18n.js`). Der deutsche Text bleibt als Inhalt im HTML stehen (Rückfall ohne JavaScript).
- Texte, die JavaScript setzt, holen sich den Wortlaut über `I18n.t('schluessel', { n: 3 })`.
  Alles, was dynamisch gesetzt wurde, wird in `I18n.onChange(function () { … })` neu gesetzt
  (Knopfbeschriftung Start/Pause, Statuszeile, Listen, Auswahlfelder, Canvas neu zeichnen).
- Schlüssel: Kleinbuchstaben mit Punkten, nach Bereich (`sim.start`, `rules.separation`, `hud.fps`,
  `about.p1`, `explain.idea` …). Platzhalter in geschweiften Klammern: `{n}`.
- Engine-/Rechenmodule (alles, was die Tests laden) bleiben frei von Texten und von `I18n`. Liefert eine
  Engine deutsche Namen (z. B. Preset-Namen), dann gibt sie künftig einen stabilen Schlüssel zurück und
  die Oberfläche übersetzt ihn.
- Arabisch: logische CSS-Eigenschaften verwenden (`margin-inline-start`, `padding-inline-end`,
  `inset-inline-start`, `text-align: start`) statt `left`/`right`, wo das Layout sonst nicht spiegelt.
  Seitenleiste und Kopfzeile sollen auf Arabisch gespiegelt sein, Zeichenflächen nicht.

## 3. Erklärkasten „So funktioniert es“

Jede Demo bekommt einen Erklärkasten in allen drei Sprachen, erreichbar über den vorhandenen „Über“-Abschnitt
bzw. einen Knopf in der Kopfzeile. Gliederung (Schlüssel `explain.*`):

1. **Die Idee** – zwei, drei Sätze mit einem Bild aus dem Alltag, Schulmathematik reicht.
2. **So arbeitet der Algorithmus** – drei bis fünf nummerierte Schritte.
3. **Die Mathematik dahinter** – die Kernformel in `<span class="formula">`/`<div class="formula">` und ein
   Satz, was sie bedeutet.
4. **Ausprobieren** – ein konkreter Tipp mit den echten Reglern/Knöpfen dieser Demo.

Der arabische Wortlaut steht fertig in `C:\dev\Portfolio-Altahhan\algorithms-ar.html` (Abschnitt mit der im
Auftrag genannten `id`). Er wird übernommen und nur dort angepasst, wo er nicht zu den Bedienelementen der
Demo passt. Deutsch und Englisch sind inhaltsgleiche Fassungen davon, einfach und klar, keine wörtliche
Übersetzung. Dieselbe Datei ist die Wortliste für arabische Fachbegriffe (الشجرة الرباعية، الإنتروبيا،
الانتشار، التباعد …).

Bereits vorhandene deutsche Erklärtexte der Demo („Über“, Hinweise unter den Reglern, Mathe-Panel) bleiben
erhalten und werden mit übersetzt.

## 4. Tests und Abnahme

- `node --test` bleibt grün. Neuer Test `test/lang.test.js`: alle drei Sprachen haben **dieselben**
  Schlüssel, kein Wert ist leer, Platzhalter `{…}` stimmen je Schlüssel überein, und jeder in `index.html`
  und in `js/*.js` benutzte Schlüssel (`data-i18n…`, `I18n.t('…')`) existiert im Wörterbuch.
- Sichtprüfung mit Edge ohne Fenster in allen drei Sprachen (Bilder ansehen, nicht nur erzeugen):

  ```bash
  node serve.js <PORT> &          # eigener Port des Projekts, danach wieder beenden
  "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --no-first-run \
    --user-data-dir="C:\\Users\\mmt-m\\AppData\\Local\\Temp\\i18n-<projekt>-ar" --hide-scrollbars \
    --window-size=1366,900 --virtual-time-budget=6000 \
    --screenshot="C:\\Users\\mmt-m\\AppData\\Local\\Temp\\i18n-<projekt>-ar.png" "http://localhost:<PORT>/?lang=ar"
  ```

  Je Sprache ein eigener `--user-data-dir`. Geprüft wird: kein deutscher Rest, arabische Seite gespiegelt
  und lesbar, nichts läuft aus dem Kasten, Formeln stehen links nach rechts.
- **Nicht benutzen:** die Browser-Werkzeuge der Sitzung (`mcp__Claude_Browser__*`, `preview_start`). Mehrere
  Aufträge laufen gleichzeitig und teilen sich diesen einen Browser.
- Nur das eigene Projekt anfassen. Kein Push. Ein lokaler Commit am Ende, wenn das Projekt ein Git-Repo ist.
