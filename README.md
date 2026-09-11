# Portfolio – Mhd Mohanad Altahhan

Statische Portfolio-Website in drei Sprachen (Deutsch, Englisch, Arabisch mit RTL). Kein Build, keine Abhängigkeiten außer dem Partikel-Hintergrund, der als Bibliothek vom CDN geladen wird.

## Lokal ansehen

```bash
node serve.js
```

Danach http://localhost:8108 öffnen. Alternativ `index.html` direkt im Browser öffnen.

## Struktur

```
index.html        deutsche Startseite
index-en.html     englische Fassung
index-ar.html     arabische Fassung (dir="rtl")
datenschutz.html  Datenschutzerklärung
404.html          Fehlerseite
css/style.css     Design (Glas-Karten, Sprachumschalter, RTL)
js/app.js         tsParticles-Konfiguration
site.webmanifest  PWA-Manifest, Favicons im Wurzelverzeichnis
serve.js          kleiner statischer Server für die lokale Entwicklung
docs/analyse.md   Bestandsaufnahme vom 12.09.2026
```

## Veröffentlichen

Der Ordner kann unverändert auf jeden statischen Host hochgeladen werden (GitHub Pages, Netlify, ein Unterordner auf jadaul.com). Alle Pfade sind relativ, die Seite funktioniert auch in einem Unterverzeichnis.

## Hinweise

- Das Favicon wurde mit der Schrift Kaushan Script erzeugt (favicon.io).
- Der Partikel-Hintergrund nutzt tsParticles 2.12 von jsDelivr. Ohne Netz bleibt der Hintergrund schwarz, die Seite bleibt lesbar.
