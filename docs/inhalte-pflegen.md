# Inhalte pflegen

Die Seite ist reines HTML/CSS/JS ohne Build. Texte, die sich öfter ändern, liegen in
`content/*.json`; alles andere steht direkt im HTML. Nach jeder Änderung `npm test`
ausführen (prüft JSON und alle Links) und lokal mit `node serve.js` ansehen
(http://localhost:8108).

## Welche Datei für welchen Text?

| Was ändern? | Wo? |
|---|---|
| Hero: Rollenzeile, Zwei-Satz-Claim | `content/site.json` → `hero` **und** Fallback im HTML (`data-site="hero.role"` / `"hero.claim"`) |
| Über mich: drei Absätze | `content/site.json` → `about.paragraphs` **und** Fallback im HTML (`data-site="about.paragraphs"`) |
| „Kurz gesagt“-Kasten | `content/site.json` → `about.factsTitle`, `about.facts` **und** Fallback im HTML |
| Werdegang (Zeitleiste) | `content/site.json` → `timeline` **und** Fallback im HTML (`data-site="timeline"`) |
| Kontakt-Buttons | `content/site.json` → `contact` **und** Fallback im HTML (`data-site="contact"`) |
| Projekte auf der Projekte-Seite | **nur** `content/projects.json` (kein HTML-Fallback nötig) |
| Fakten-Pills im Hero | direkt in `index.html`, `index-en.html`, `index-ar.html` (`<ul class="hero__facts">`) |
| Kenntnisse (Chips) | direkt im HTML, Abschnitt `id="kenntnisse"` / `"skills"` (ändert sich selten) |
| Die drei Projekt-Highlights auf der Startseite | direkt im HTML, Abschnitt `id="projekte"` / `"projects"` |
| Seitentitel, Meta-Description | `<head>` der jeweiligen HTML-Datei |
| Datenschutz | `datenschutz.html` (Datum „Stand:“ nicht vergessen) |
| Farben, Abstände, Schriften | `css/style.css`, Block `:root` (dunkel) und `html[data-theme="light"]` (hell) |
| UI-Beschriftungen der Projekte-Seite (Filter, Status, „Demo folgt“) | `js/projects.js`, Objekt `UI` |

**Warum doppelt (JSON + HTML)?** Die Startseiten laden `content/site.json` per JavaScript
und überschreiben die markierten Stellen. Ohne JavaScript, beim Öffnen per Doppelklick
(`file://`) oder wenn die JSON nicht geladen werden kann, bleibt der Text aus dem HTML
stehen. Deshalb: Bei Änderungen an diesen Texten beide Stellen anpassen – oder nur die
JSON, wenn der HTML-Fallback ruhig etwas älter sein darf. Die JSON gewinnt immer.

## Struktur von `content/site.json`

```json
{
  "de": {
    "hero":  { "role": "…", "claim": "…" },
    "about": { "paragraphs": ["…", "…", "…"], "factsTitle": "Kurz gesagt", "facts": ["…", "…"] },
    "timeline": [ { "when": "seit 01/2022", "title": "…", "text": "…" } ],
    "contact":  [ { "label": "GitHub", "href": "https://github.com/…" } ]
  },
  "en": { … gleiche Struktur … },
  "ar": { … gleiche Struktur … }
}
```

- `when` ist freier Text (`20xx`, `2019–2021`, `seit 2024`). Die Einträge mit `"_todo"`
  enthalten noch Platzhalter `20xx` – bitte durch echte Jahre ersetzen und `_todo` löschen.
- `contact[].href` muss mit `https://`, `http://` oder `mailto:` beginnen, sonst wird der
  Eintrag ignoriert.
- Es wird nur Text eingesetzt, kein HTML. Auf der arabischen Seite werden lateinische
  Wörter (`.NET`, `ASP.NET Core`, `C#`) automatisch links-nach-rechts isoliert.
- Schlüssel, die mit `_` beginnen (`_hinweis`, `_todo`), sind Notizen und werden ignoriert.

## Struktur von `content/projects.json`

```json
{
  "projects": [
    {
      "id": "jadaul",
      "category": "produkt",
      "year": "2024–2026",
      "status": "live",
      "title":   { "de": "…", "en": "…", "ar": "…" },
      "summary": { "de": "…", "en": "…", "ar": "…" },
      "tags": ["ASP.NET Core", "SQL Server"],
      "links": { "demo": "https://jadaul.com", "repo": "https://github.com/…" },
      "highlight": true
    }
  ]
}
```

| Feld | Werte |
|---|---|
| `id` | eindeutig, nur Kleinbuchstaben/Bindestrich |
| `category` | `produkt`, `mathe-demo`, `lernprojekt` (bestimmt den Filter-Chip) |
| `year` | Text oder `null` (wird dann nicht angezeigt) |
| `status` | `live`, `lokal`, `privat`, `in-arbeit` (bestimmt Farbe und Text des Badges) |
| `title`, `summary` | je ein Objekt mit `de`, `en`, `ar`; 1–2 Sätze für `summary` |
| `tags` | Liste kurzer Technik-Begriffe (Chips) |
| `links.demo` | optional, öffentliche URL → Button „Demo ansehen“ |
| `links.repo` | optional, eine URL **oder** eine Liste von URLs → Button(s) „Code auf GitHub“ |
| `highlight` | `true` = wird auf der Projekte-Seite vor allen anderen gezeigt |

Karten ohne `demo` und ohne `repo` zeigen „Demo folgt“ / „Coming soon“ / „قريباً“.
Die Reihenfolge in der Datei ist die Reihenfolge auf der Seite (Highlights zuerst).
Ein Filter lässt sich verlinken: `projekte.html?filter=mathe-demo` (auch `produkt`,
`lernprojekt`); so verweisen die Startseiten-Karten auf die passende Kategorie.

### Ein Projekt hinzufügen

1. In `content/projects.json` einen neuen Block in die Liste `projects` kopieren (am besten
   einen vorhandenen als Vorlage), `id` eindeutig vergeben, alle drei Sprachen füllen.
2. `npm test` ausführen – das Skript meldet fehlende Felder oder falsche Werte.
3. `node serve.js` starten und `http://localhost:8108/projekte.html` (bzw.
   `projects-en.html`, `projects-ar.html`) prüfen.
4. Soll das Projekt auch auf der Startseite erscheinen: eine der drei Highlight-Karten in
   `index.html`, `index-en.html`, `index-ar.html` von Hand anpassen.

Sobald eine Mathe-Demo online ist: `links.demo` eintragen und `status` auf `live` setzen.

## Sprachen

| Sprache | Startseite | Projekte |
|---|---|---|
| Deutsch | `index.html` | `projekte.html` |
| Englisch | `index-en.html` | `projects-en.html` |
| Arabisch (RTL) | `index-ar.html` | `projects-ar.html` |

Die Sprache erkennt das JavaScript am `lang`-Attribut von `<html>`; die arabischen Seiten
tragen zusätzlich `dir="rtl"`. Im arabischen HTML werden lateinische Begriffe in
`<span class="ltr">…</span>` gesetzt, damit Punkte und Klammern richtig stehen.

## Design

- Farben und Abstände sind CSS-Variablen in `css/style.css` (`:root` = dunkel,
  `html[data-theme="light"]` = hell). Der Umschalter (☀/☽ in der Kopfleiste) merkt sich die
  Wahl in `localStorage` unter `portfolio.theme`.
- Hintergrund: Karopapier (CSS) + Partikelnetz (`js/background.js`, Partikelzahl, Linien-
  Distanz und Mausradius stehen oben in der Datei als Konstanten). Bei
  `prefers-reduced-motion` bleibt die Animation aus.
- Abschnittsnummern `§ 01 …` und die Formel-Wasserzeichen sind reine Dekoration im HTML.

## Lokal ansehen und prüfen

```bash
node serve.js        # http://localhost:8108
npm test             # tools/check-links.js: JSON gültig, alle Links/Anker vorhanden, keine externen Ladevorgänge
```
