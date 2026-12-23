# Portfolio – Mhd Mohanad Altahhan

Statische Portfolio-Website in drei Sprachen (Deutsch, Englisch, Arabisch mit RTL).
Kein Build, keine Abhängigkeiten, keine externen Ladevorgänge – Systemschriften,
Lichtkugel und Lichthintergrund aus eigenem Code, Inhalte in kleinen JS-Datendateien. Alle Hobby-Projekte
(Mathe-Demos, Lernprojekte) liegen als spielbare Demos mit Vorschaubild direkt in der Seite.

## Lokal ansehen

```bash
node serve.js          # http://localhost:8108
npm test               # prüft Datendateien, alle Links/Anker, Demos + Vorschaubilder, Altlasten
npm run sync-demos     # kopiert die Hobby-Projekte aus C:\dev\… nach demos/ (Blazor: dotnet publish)
npm run thumbs         # rendert thumbs/<slug>.png mit headless Edge (startet serve.js kurz auf 8108)
```

`index.html` und `projekte.html` funktionieren auch per Doppelklick (`file://`): Die Inhalte
kommen aus `content/site.js` und `content/projects.js`, die per `<script>` geladen werden.
Nur die Blazor-Demo (Wave Function Collapse) braucht einen echten Webserver.

## Struktur

```
index.html            deutsche Startseite (Hero, Über mich, Werdegang, Kenntnisse, Projekte, Kontakt)
index-en.html         englische Fassung
index-ar.html         arabische Fassung (dir="rtl")
projekte.html         Projekte-Galerie (deutsch): Karten mit Vorschaubild, Filter, „Öffnen ↗“
projects-en.html      Projekte-Galerie (englisch)
projects-ar.html      Projekte-Galerie (arabisch)
datenschutz.html      Datenschutzerklärung
404.html              Fehlerseite
content/site.js       Texte der Startseite (Hero, Über mich, Werdegang, Kontakt) in de/en/ar → window.PORTFOLIO_SITE
content/projects.js   alle Projekte mit Kategorie, Status, Tags, demo/thumb, Links in de/en/ar → window.PORTFOLIO_PROJECTS
demos/<slug>/         gebündelte Demos (generiert von tools/sync-demos.js – NICHT von Hand ändern)
thumbs/<slug>.png     Vorschaubilder 1200×750 (generiert von tools/make-thumbs.js)
css/style.css         Design: Farbvariablen (dunkel/hell), Karopapier-Raster, Karten, Galerie, Timeline, RTL
js/background.js      Sanftes Licht auf Karopapier und Kartenrändern (alle Seiten)
js/lightball.js       Lichtkugel im Kopfbereich der drei Startseiten
js/ui.js              Kopfleiste: Theme-Umschalter, Hamburger-Menü, aktiver Abschnitt, Einblenden
js/site.js            setzt window.PORTFOLIO_SITE in die Startseiten ein
js/projects.js        rendert window.PORTFOLIO_PROJECTS als Galerie mit Filter-Chips und Status-Badges
tools/demos.config.js Tabelle der Demos: slug, Quellordner, Typ (static | blazor) – eine Zeile je Demo
tools/sync-demos.js   kopiert die Demos nach demos/ (npm run sync-demos)
tools/make-thumbs.js  rendert die Vorschaubilder (npm run thumbs)
tools/check-links.js  Prüfskript für npm test
docs/inhalte-pflegen.md  Anleitung: welche Datei für welchen Text, Datenstruktur, Projekt/Demo hinzufügen
docs/analyse.md       Bestandsaufnahme vom 12.09.2026 (vor dem Redesign)
serve.js              kleiner statischer Server für die lokale Entwicklung
site.webmanifest      PWA-Manifest, Favicons im Wurzelverzeichnis
```

## Inhalte ändern

Siehe `docs/inhalte-pflegen.md`. Kurzfassung: Projekte nur in `content/projects.js`;
Hero-, Über-mich-, Werdegang- und Kontakt-Texte in `content/site.js` (plus gleicher
Fallback-Text im HTML); Kenntnisse und die drei Startseiten-Highlights direkt im HTML.

Die Datendateien sind absichtlich JSON-formatiert (`window.PORTFOLIO_… = { … };`), damit sie
ohne Server laden; `npm test` prüft sie als JSON. Für ein späteres Decap CMS wieder auf
JSON umstellen (Kopf und Semikolon entfernen, `fetch()` in `js/site.js` / `js/projects.js`).

## Demos aktualisieren

Die Quellprojekte liegen außerhalb dieses Repos (`C:\dev\GameOfLife`, `C:\dev\Boids`, …,
`C:\dev\WaveFunctionCollapse`). Nach Änderungen dort:

```bash
npm run sync-demos            # alle Demos neu kopieren (oder: node tools/sync-demos.js boids)
npm run thumbs                # Vorschaubilder neu rendern (oder: node tools/make-thumbs.js boids)
npm test
```

`sync-demos` kopiert nur Laufzeitdateien (index.html, css/, js/, referenzierte Assets), nie
`test/`, `serve.js`, `package.json`, `README.md`, `.git`. Für Wave Function Collapse läuft
`dotnet publish -c Release`; das Ergebnis (≈ 9 MB, `_framework/` mit `.wasm`) wird ohne
`.br`/`.gz`-Duplikate übernommen und mit `<base href="./">` unterordnertauglich gemacht.
Fehlt `dotnet`, wird nur diese Demo mit Warnung übersprungen.

`thumbs` fotografiert jede Demo mit headless Edge (1200×750) über den eigenen `serve.js`
auf Port 8108 – `http` statt `file://`, weil Blazor und Web Worker so nicht laden. Jadaul
wird direkt von https://jadaul.com fotografiert; schlägt das fehl, entsteht ein SVG-
Platzhalter mit Initialen. Demos, die erst nach einem Klick loslaufen, zeigen ihren
Startzustand – das ist gewollt.

## Veröffentlichen

Der Ordner kann unverändert auf jeden statischen Host hochgeladen werden (GitHub Pages,
Netlify, ein Unterordner auf jadaul.com). Alle Pfade sind relativ, die Seite funktioniert
auch in einem Unterverzeichnis. Für die Blazor-Demo muss der Host `.wasm` als
`application/wasm` ausliefern (tun GitHub Pages, Netlify und IIS mit Standard-MIME-Map).

## Hinweise

- Das Favicon wurde mit der Schrift Kaushan Script erzeugt (favicon.io).
- Hell/Dunkel wird nur lokal im Browser gespeichert (`localStorage`), es gibt keine Cookies.
- Die Lichtkugel pausiert bei verstecktem Tab und außerhalb des Bildes. Bei
  `prefers-reduced-motion` dreht sie sich nicht, das Licht folgt aber der Maus.
- `demos/` und `thumbs/` sind generiert und eingecheckt, damit der Host nichts bauen muss;
  `.gitattributes` markiert `demos/wave-function-collapse/_framework/**` als binär.
