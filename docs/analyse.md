# Analyse der Portfolio-Website (Stand 12.09.2026)

Übernommen aus `C:\Users\mmt-m\WebstormProjects\Portfolio-Altahhan` (letzte Änderung 8. Juli 2025, `index-ar.html`). Statische Seite auf Basis des HTML5-Boilerplate, drei Sprachfassungen (Deutsch, Englisch, Arabisch mit RTL), Partikel-Hintergrund über tsParticles 2.12 vom CDN, Datenschutzseite, Cookie-Hinweis. Kein Build nötig, Webpack-Konfiguration liegt bei, ist aber für den Betrieb unnötig und im Produktionsmodus sogar kaputt (siehe unten).

Lokal starten: `node serve.js` → http://localhost:8108

## Was funktioniert

- Alle drei Sprachseiten laden ohne Konsolenfehler, tsParticles zeichnet 120 Partikel mit Verbindungslinien, Hover-Grab und Klick-Push.
- Layout: Glas-Karten (halbtransparent, Blur) für Über mich, Kenntnisse, Projekte, Kontakt; Sprachumschalter oben rechts; responsive dank Viewport-Meta und `max-width: 800px`.
- Arabische Seite mit `dir="rtl"` und `<span dir="ltr">` um Technik-Begriffe, das ist sauber gelöst.
- SEO-Grundlagen: Titel, Description, robots.txt, Favicons in allen Größen, Manifest.

## Kritische Punkte (vor einer Veröffentlichung beheben)

1. **Alle vier Projekt-Links sind tot.** `ms-solution.eu` liefert eine Parkseite des Registrars („This domain has just been registered"), die Subdomains `timetable.`, `pos.` und `inventory.ms-solution.eu` existieren im DNS nicht. Die Projekte-Sektion ist damit das schwächste Element der Seite, obwohl sie das wichtigste sein sollte. Seit August 2026 gibt es mit **jadaul.com** eine echte Produkt-Domain für den Stundenplan.
2. **LinkedIn-Link ohne Protokoll**: `href="www.linkedin.com/..."` wird als relativer Pfad interpretiert und führt auf `…/www.linkedin.com/…` der eigenen Seite (404). In allen drei Sprachfassungen. Fix: `https://` voranstellen.
3. **Indeed-Profil liefert 404**: `https://de.indeed.com/p/Mohanad-Altahhan` existiert nicht mehr. Link entfernen.
4. **Platzhalter in der Datenschutzerklärung**: „DEINE_EMAIL@DEINE_DOMAIN" steht noch im Text. Außerdem nennt sie GoDaddy als Hoster, das muss zum tatsächlichen Hosting passen.
5. **Manifest leer**: `site.webmanifest` hat leere `name`/`short_name`, helle Farben (`#fafafa`) zur dunklen Seite und `start_url` mit UTM-Parameter. Die generierte Variante in `favicon_io (1)/site.webmanifest` ist die bessere Vorlage.

## Aufräumen

- Doppelte Altdateien im Wurzelverzeichnis: `style.css` und `app.js` sind die erste Version (Juni 2025), benutzt werden `css/style.css` und `js/app.js`. Das Zip `Altahhan v 0.0.0.zip` enthält genau diese drei Alt-Dateien.
- `favicon_io (1)/` und `favicon_io (1).zip` sind der Download des Favicon-Generators; die Dateien liegen bereits entpackt im Wurzelverzeichnis. `about.txt` gehört dazu (Font-Hinweis Kaushan Script).
- `img/` und `js/vendor/` sind leer (nur `.gitkeep`).
- `package.json`: Name ist ein Leerzeichen, Beschreibung/Autor/Lizenz leer, `test` schlägt absichtlich fehl. Webpack, Dev-Server, HtmlWebpackPlugin und CopyPlugin sind für eine Seite mit einer 18-Zeilen-JS-Datei Ballast.
- `webpack.config.prod.js` würde nur `index.html` bauen: `index-en.html`, `index-ar.html`, `datenschutz.html`, die PNG-Favicons und `apple-touch-icon.png` fehlen in der Copy-Liste. Ein `npm run build` erzeugt also eine unvollständige Seite. Entweder entfernen oder ergänzen.
- `404.html` ist die englische Boilerplate-Seite ohne Design der Hauptseite.
- CSS: `.about`, `.projects`, `.Skills`, `.contact`, `.section` tragen fünfmal denselben Glas-Karten-Block; `.Skills` und `.section` werden nirgends verwendet. Eine gemeinsame Klasse `.card` reicht. Der RTL-Block steht doppelt (Zeile 740 und 831). Viele auskommentierte Reste.
- HTML: mehrere auskommentierte Absätze mit älteren Textfassungen und Platzhalter-Social-Icons im Footer; die englische Seite hat die Überschrift „Meine Projekte" auf Deutsch; die Projektnamen „pos", „inventory", „timetable" sind klein geschrieben und ohne Beschreibung, was der Stack ist.
- Favicon-Pfade sind absolut (`/favicon-32x32.png`). Auf GitHub Pages unter `nutzer.github.io/repo/` bricht das; relative Pfade sind robuster.
- Der Cookie-Hinweis merkt sich das OK nicht (kein localStorage), erscheint also bei jedem Seitenaufruf. Da die Seite keine Cookies setzt, ist der Banner rechtlich nicht nötig, ein dezenter Hinweis im Footer reicht.
- tsParticles wird per CDN geladen; ohne Netz bleibt der Hintergrund schwarz, und die Konfiguration nutzt v1-Schlüssel (`line_linked`, `onhover`), die v2 nur über Kompatibilität versteht. Alternativ: den eigenen Particle-Network-Code aus `C:\dev\ParticleNetwork` einbetten, dann ist die Seite abhängigkeitsfrei und zeigt eigenen Code.

## Inhaltlich

- Der Text ist stark auf Schlagworte verdichtet und in allen drei Sprachen fast identisch. Was fehlt, ist das, was ein Portfolio ausmacht: konkrete Projekte mit Screenshot, Stack, Rolle und Link. Kandidaten aus `C:\dev`: Jadaul (Stundenplan, jadaul.com), SmartPOS, Quiz-Plattform, und die Mathe-Visualisierungen (Game of Life, Fraktal-Explorer, Fluid-Simulation, Boids, Particle Network) als spielbare Demos, die zur Mathe-Vergangenheit passen.
- Der Lebenslauf-Aspekt „Mathematiklehrer, Fachinformatiker, seit 2022 Fullstack" steht nur auskommentiert im Quelltext. Eine kurze Zeitleiste wäre glaubwürdiger als die Adjektive.
- Zwei Anlaufstellen für Kontakt (E-Mail, GitHub, LinkedIn, Xing) reichen; Indeed ist tot.

## Empfohlene Reihenfolge

1. Fix-Runde: Links (LinkedIn, Indeed, Projekte), Datenschutz-Platzhalter, Manifest, Altdateien und Zips löschen, CSS zusammenfassen, Webpack entfernen oder reparieren.
2. Inhalt: Projekte-Sektion mit echten, erreichbaren Projekten und den Mathe-Demos; Zeitleiste.
3. Veröffentlichung: GitHub Pages aus diesem Repo oder Unterordner auf jadaul.com; danach Datenschutz an den Hoster anpassen.
