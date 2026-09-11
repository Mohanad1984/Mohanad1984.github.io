# Portfolio – Mhd Mohanad Altahhan

Statische Portfolio-Website in drei Sprachen (Deutsch, Englisch, Arabisch mit RTL).
Kein Build, keine Abhängigkeiten, keine externen Ladevorgänge – Systemschriften,
eigener Partikel-Hintergrund, Inhalte in JSON-Dateien.

## Lokal ansehen

```bash
node serve.js     # http://localhost:8108
npm test          # prüft JSON-Dateien, alle Links/Anker und Altlasten
```

Alternativ `index.html` direkt im Browser öffnen (dann bleibt der statische Fallback-Text
aus dem HTML stehen, weil `content/*.json` per `file://` nicht geladen werden kann).

## Struktur

```
index.html          deutsche Startseite (Hero, Über mich, Werdegang, Kenntnisse, Projekte, Kontakt)
index-en.html       englische Fassung
index-ar.html       arabische Fassung (dir="rtl")
projekte.html       Projekte-Seite (deutsch), rendert content/projects.json
projects-en.html    Projekte-Seite (englisch)
projects-ar.html    Projekte-Seite (arabisch)
datenschutz.html    Datenschutzerklärung
404.html            Fehlerseite
content/site.json   Texte der Startseite (Hero, Über mich, Werdegang, Kontakt) in de/en/ar
content/projects.json  alle Projekte mit Kategorie, Status, Tags, Links in de/en/ar
css/style.css       Design: Farbvariablen (dunkel/hell), Karopapier-Raster, Karten, Timeline, RTL
js/background.js    Partikelnetz-Hintergrund (eigener Code, ~120 Zeilen)
js/ui.js            Kopfleiste: Theme-Umschalter, Hamburger-Menü, aktiver Abschnitt, Einblenden
js/site.js          setzt content/site.json in die Startseiten ein
js/projects.js      rendert content/projects.json mit Filter-Chips und Status-Badges
tools/check-links.js  Prüfskript für npm test
docs/inhalte-pflegen.md  Anleitung: welche Datei für welchen Text, JSON-Struktur, Projekt hinzufügen
docs/analyse.md     Bestandsaufnahme vom 12.09.2026 (vor dem Redesign)
serve.js            kleiner statischer Server für die lokale Entwicklung
site.webmanifest    PWA-Manifest, Favicons im Wurzelverzeichnis
```

## Inhalte ändern

Siehe `docs/inhalte-pflegen.md`. Kurzfassung: Projekte nur in `content/projects.json`;
Hero-, Über-mich-, Werdegang- und Kontakt-Texte in `content/site.json` (plus gleicher
Fallback-Text im HTML); Kenntnisse und die drei Startseiten-Highlights direkt im HTML.

## Veröffentlichen

Der Ordner kann unverändert auf jeden statischen Host hochgeladen werden (GitHub Pages,
Netlify, ein Unterordner auf jadaul.com). Alle Pfade sind relativ, die Seite funktioniert
auch in einem Unterverzeichnis. Für `content/*.json` muss der Host JSON ausliefern (tut
jeder).

## Hinweise

- Das Favicon wurde mit der Schrift Kaushan Script erzeugt (favicon.io).
- Hell/Dunkel wird nur lokal im Browser gespeichert (`localStorage`), es gibt keine Cookies.
- Der Partikel-Hintergrund ist eine schlanke Fassung des eigenen Projekts „Particle Network“
  und pausiert bei verstecktem Tab bzw. bleibt bei `prefers-reduced-motion` aus.
