# Inhalte pflegen

Die Seite ist reines HTML/CSS/JS ohne Build. Texte, die sich öfter ändern, liegen in
`content/site.js` und `content/projects.js`; alles andere steht direkt im HTML. Nach jeder
Änderung `npm test` ausführen (prüft die Datendateien, alle Links, Demos und Vorschaubilder)
und lokal mit `node serve.js` ansehen (http://localhost:8108) – oder die HTML-Datei einfach
per Doppelklick öffnen, das funktioniert seit den JS-Datendateien ebenfalls.

## Welche Datei für welchen Text?

| Was ändern? | Wo? |
|---|---|
| Hero: Rollenzeile, Zwei-Satz-Claim | `content/site.js` → `hero` **und** Fallback im HTML (`data-site="hero.role"` / `"hero.claim"`) |
| Über mich: drei Absätze | `content/site.js` → `about.paragraphs` **und** Fallback im HTML (`data-site="about.paragraphs"`) |
| „Kurz gesagt“-Kasten | `content/site.js` → `about.factsTitle`, `about.facts` **und** Fallback im HTML |
| Werdegang (Zeitleiste) | `content/site.js` → `timeline` **und** Fallback im HTML (`data-site="timeline"`) |
| Kontakt-Buttons | `content/site.js` → `contact` **und** Fallback im HTML (`data-site="contact"`) |
| Projekte in der Galerie | **nur** `content/projects.js` (kein HTML-Fallback nötig) |
| Eine neue Demo bündeln | `tools/demos.config.js` (eine Zeile) + `content/projects.js` (ein Eintrag), siehe unten |
| Fakten-Pills im Hero | direkt in `index.html`, `index-en.html`, `index-ar.html` (`<ul class="hero__facts">`) |
| Kenntnisse (Chips) | direkt im HTML, Abschnitt `id="kenntnisse"` / `"skills"` (ändert sich selten) |
| Die drei Projekt-Highlights auf der Startseite | direkt im HTML, Abschnitt `id="projekte"` / `"projects"` |
| Seitentitel, Meta-Description, Galerie-Einleitung | `<head>` bzw. `<p class="section__lead">` der jeweiligen HTML-Datei |
| Datenschutz | `datenschutz.html` (Datum „Stand:“ nicht vergessen) |
| Farben, Abstände, Schriften | `css/style.css`, Block `:root` (dunkel) und `html[data-theme="light"]` (hell) |
| UI-Beschriftungen der Galerie (Filter, Status, „Öffnen ↗“) | `js/projects.js`, Objekt `UI` |

**Warum doppelt (Datendatei + HTML)?** Die Startseiten laden `content/site.js` per `<script>`
und überschreiben die markierten Stellen. Ohne JavaScript bleibt der Text aus dem HTML
stehen. Deshalb: Bei Änderungen an diesen Texten beide Stellen anpassen – oder nur die
Datendatei, wenn der HTML-Fallback ruhig etwas älter sein darf. Die Datendatei gewinnt immer.

## Die Datendateien sind JSON in einer JS-Hülle

`content/site.js` und `content/projects.js` sehen so aus:

```js
window.PORTFOLIO_SITE = {
  … normales JSON …
};
```

Nur die erste Zeile (`window.PORTFOLIO_SITE = ` bzw. `window.PORTFOLIO_PROJECTS = `) und das
Semikolon am Ende sind JavaScript. Grund: Eine echte `.json` müsste per `fetch()` geladen
werden, und das blockiert der Browser beim Öffnen per Doppelklick (`file://`) – die Galerie
zeigte dann „تعذّر تحميل قائمة المشاريع“. Ein `<script>`-Tag lädt überall.

Regeln beim Bearbeiten (wie bei JSON):

- doppelte Anführungszeichen, kein Komma nach dem letzten Eintrag, keine Kommentare im Inhalt
  (der Kommentar oben im Datei-Kopf ist in Ordnung);
- `npm test` schneidet den Kopf ab und prüft den Rest mit `JSON.parse` – Fehler werden mit
  Position gemeldet;
- Schlüssel, die mit `_` beginnen (`_hinweis`, `_todo`), sind Notizen und werden ignoriert.

Für ein späteres Decap CMS wieder auf JSON umstellen: Kopf und Semikolon entfernen, Datei in
`.json` umbenennen, in `js/site.js` / `js/projects.js` wieder `fetch()` verwenden und die
`<script src="content/…">`-Zeilen aus den HTML-Seiten nehmen.

## Struktur von `content/site.js`

```js
window.PORTFOLIO_SITE = {
  "de": {
    "hero":  { "role": "…", "claim": "…" },
    "about": { "paragraphs": ["…", "…", "…"], "factsTitle": "Kurz gesagt", "facts": ["…", "…"] },
    "timeline": [ { "when": "seit 01/2022", "title": "…", "text": "…" } ],
    "contact":  [ { "label": "GitHub", "href": "https://github.com/…" } ]
  },
  "en": { … gleiche Struktur … },
  "ar": { … gleiche Struktur … }
};
```

- `when` ist freier Text (`2006–2014`, `9 Monate`, `seit 2024`). Bleibt es leer (`""`), zeigt die
  Seite den Eintrag ohne Zeitangabe.
- `contact[].href` muss mit `https://`, `http://` oder `mailto:` beginnen, sonst wird der
  Eintrag ignoriert.
- Es wird nur Text eingesetzt, kein HTML. Auf der arabischen Seite werden lateinische
  Wörter (`.NET`, `ASP.NET Core`, `C#`) automatisch links-nach-rechts isoliert.

## Struktur von `content/projects.js`

```js
window.PORTFOLIO_PROJECTS = [
  {
    "id": "boids",
    "category": "mathe-demo",
    "year": "2026",
    "status": "live",
    "title":   { "de": "…", "en": "…", "ar": "…" },
    "summary": { "de": "…", "en": "…", "ar": "…" },
    "tags": ["JavaScript", "Canvas", "Quadtree"],
    "demo": "demos/boids/index.html",
    "thumb": "thumbs/boids.png",
    "links": { "repo": "https://github.com/…" },
    "highlight": false
  }
];
```

| Feld | Werte |
|---|---|
| `id` | eindeutig, nur Kleinbuchstaben/Bindestrich |
| `category` | `produkt`, `werkzeug`, `fork`, `algorithmus`, `mathe-demo`, `lernprojekt` (bestimmt den Filter-Chip) |
| `year` | Text oder `null` (wird dann nicht angezeigt) |
| `status` | `live`, `lokal`, `privat`, `in-arbeit`, `im-einsatz` (bestimmt Farbe und Text des Badges) |
| `title`, `summary` | je ein Objekt mit `de`, `en`, `ar`; 1–2 Sätze für `summary` |
| `tags` | Liste kurzer Technik-Begriffe (Chips) |
| `demo` | optional, gebündelte Demo: immer `demos/<slug>/index.html` → Button „Öffnen ↗“, ganze Karte klickbar |
| `thumb` | optional, Vorschaubild: `thumbs/<slug>.png` (16:10; wird von `npm run thumbs` erzeugt) |
| `links.demo` | optional, externe URL (Produkte wie Jadaul) → ebenfalls „Öffnen ↗“ |
| `page` | optional, eigene Projektseite je Sprache: `{ "de": "x.html", "en": "x-en.html", "ar": "x-ar.html" }` → Button „Details“; „Öffnen ↗“ führt dann zusätzlich zu `links.demo`. Bilder dazu in `img/<name>/` – nur mit erfundenen Daten |
| `links.repo` | optional, eine URL **oder** eine Liste von URLs → Button(s) „Code auf GitHub“ |
| `highlight` | `true` = wird in der Galerie vor allen anderen gezeigt |
| `explain` | optional, `{ "ar": "algorithms-ar.html#anker" }` → Knopf „الشرح“ auf der arabischen Galerie; die Erklärtexte stehen direkt in `algorithms-ar.html` |

Karten ohne `thumb` bekommen eine Platzhalter-Kachel mit Initialen; Karten ohne `demo` und
ohne `links.demo` (z. B. SMS-Portal, SmartShop) haben keinen Button.
`npm test` verlangt, dass jede in `demo`/`thumb` genannte Datei wirklich existiert, und dass
`status: "live"` nur mit `demo` oder `links.demo` vorkommt.
Die Reihenfolge in der Datei ist die Reihenfolge auf der Seite (Highlights zuerst).
Ein Filter lässt sich verlinken: `projekte.html?filter=mathe-demo` (auch `produkt`,
`werkzeug`, `lernprojekt`); so verweisen die Startseiten-Karten auf die passende Kategorie.

### Ein Projekt ohne Demo hinzufügen (z. B. ein Produkt)

1. In `content/projects.js` einen neuen Block in die Liste kopieren (am besten einen
   vorhandenen als Vorlage), `id` eindeutig vergeben, alle drei Sprachen füllen; `demo` und
   `thumb` weglassen oder – bei externer Seite – `links.demo` eintragen.
2. Optional Vorschaubild: `thumb: "thumbs/<id>.png"` eintragen; `npm run thumbs <id>` fotografiert
   die `links.demo`-URL (schlägt das fehl, entsteht `thumbs/<id>.svg` – dann `thumb` auf `.svg` ändern).
3. `npm test` ausführen – das Skript meldet fehlende Felder oder falsche Werte.
4. Lokal prüfen: `node serve.js` und `http://localhost:8108/projekte.html` (bzw.
   `projects-en.html`, `projects-ar.html`), oder `projekte.html` per Doppelklick öffnen.
5. Soll das Projekt auch auf der Startseite erscheinen: eine der drei Highlight-Karten in
   `index.html`, `index-en.html`, `index-ar.html` von Hand anpassen.

### Algorithmen-Demos (demos/shared)

`pathfinding`, `sorting`, `rain-water`, `n-queens`, `hanoi` und `fourier` haben kein eigenes Projekt
in `C:\dev`, ihre Quelle liegt direkt in `demos/`:

- `demos/shared/logic.js`: die reinen Algorithmen, geprüft von `tools/test-logic.js` (läuft mit `npm test`)
- `demos/shared/algo.js`, `algo.css`: gemeinsames Gerüst (Bühne, Knöpfe, Tempo, Erklärung, C#-Kasten)
- `demos/<slug>/app.js`: Zeichnung und Texte in drei Sprachen

Deshalb stehen sie nicht in `tools/demos.config.js`. Ihre Vorschaubilder zeigen nur die Zeichenfläche
in einem ausgesuchten Moment; `npm run thumbs` immer mit slug aufrufen, sonst werden sie überschrieben.

### Eine neue Demo bündeln (Hobby-Projekt als spielbare Demo)

Voraussetzung: Das Projekt liegt als eigener Ordner mit `index.html` vor (z. B.
`C:\dev\NeuesProjekt`) und lädt seine Skripte/Styles relativ (`js/…`, `css/…`).

1. **Eine Zeile in `tools/demos.config.js`:**
   ```js
   { slug: 'neues-projekt', source: 'C:\\dev\\NeuesProjekt', title: 'Neues Projekt' },
   ```
   Für ein Blazor-WebAssembly-Projekt zusätzlich `type: 'blazor'` und als `source` den Ordner
   mit der `.csproj`; `thumbWait: 15000` gibt der App Zeit zum Laden.
2. **Ein Eintrag in `content/projects.js`** mit `"demo": "demos/neues-projekt/index.html"`,
   `"thumb": "thumbs/neues-projekt.png"` und `"status": "live"`.
3. `npm run sync-demos` – kopiert `index.html`, `css/`, `js/` und alle von `index.html`
   referenzierten Dateien nach `demos/neues-projekt/` (Zielordner wird vorher geleert;
   `test/`, `serve.js`, `package.json`, `README.md`, `docs/`, `.git` werden nie kopiert).
   Nur eine Demo: `node tools/sync-demos.js neues-projekt`.
4. `npm run thumbs` – rendert `thumbs/neues-projekt.png` (1200×750) mit headless Edge; dafür
   startet das Skript kurz `serve.js` auf Port 8108. Nur eine Demo:
   `node tools/make-thumbs.js neues-projekt`. Bild danach ansehen – Demos, die erst nach
   einem Klick loslaufen, zeigen ihren Startzustand; wer ein schöneres Bild will, legt von
   Hand ein 1200×750-PNG unter `thumbs/<slug>.png` ab.
5. `npm test`, dann Galerie lokal prüfen und committen (`demos/` und `thumbs/` gehören ins Repo).

Nach Änderungen an einem Quellprojekt genügt `npm run sync-demos` + `npm run thumbs`
(optional mit Slug), die Galerie liest nur `content/projects.js`.

Die Demos in `demos/` sind unveränderte Kopien – dort nichts von Hand ändern, sondern im
Quellprojekt, sonst überschreibt der nächste Sync die Änderung.

## Sprachen

| Sprache | Startseite | Projekte |
|---|---|---|
| Deutsch | `index.html` | `projekte.html` |
| Englisch | `index-en.html` | `projects-en.html` |
| Arabisch (RTL) | `index-ar.html` | `projects-ar.html` |

Die Sprache erkennt das JavaScript am `lang`-Attribut von `<html>`; die arabischen Seiten
tragen zusätzlich `dir="rtl"`. Im arabischen HTML werden lateinische Begriffe in
`<span class="ltr">…</span>` gesetzt, damit Punkte und Klammern richtig stehen. Die Demos
selbst sind einsprachig (meist deutsch, Game of Life mit DE/EN-Umschalter).

## Design

- Farben und Abstände sind CSS-Variablen in `css/style.css` (`:root` = dunkel,
  `html[data-theme="light"]` = hell). Der Umschalter (☀/☽ in der Kopfleiste) merkt sich die
  Wahl in `localStorage` unter `portfolio.theme`.
- Galerie-Karten: Block „Galerie“ in `css/style.css` (`.gallery__…`); Vorschaubild 16:10 mit
  `object-fit: cover`, Platzhalter-Kachel mit Karopapier und Initialen.
- Hintergrund: Karopapier (CSS) + sanftes Licht (`js/background.js`, Lampenhöhe
  und Reichweite stehen oben in der Datei als Konstanten).
- Lichtkugel der Startseiten: `js/lightball.js` (Punktzahl, Neigung, Drehtempo als Konstanten).
  Der Satz darunter steht direkt im HTML (`figcaption`) der drei Startseiten. Bei
  `prefers-reduced-motion` dreht sich die Kugel nicht.
- Abschnittsnummern `§ 01 …` sind reine Dekoration im HTML.

## Lokal ansehen und prüfen

```bash
node serve.js        # http://localhost:8108
npm test             # tools/check-links.js: Datendateien gültig, alle Links/Anker/Demos/Thumbs vorhanden, keine externen Ladevorgänge
npm run sync-demos   # Demos aus den Quellordnern neu kopieren
npm run thumbs       # Vorschaubilder neu rendern (headless Edge)
```
