# Auftrag an einen Bau-Agenten: eine Mathe-Demo dreisprachig machen

Du bekommst im Auftragstext den Projektordner, den Port, die `id` des Erklär-Abschnitts und Besonderheiten.
Dieser Text gilt für alle Demos gleich.

## Ziel

Die Demo wird dreisprachig (Deutsch, Englisch, Arabisch mit Rechts-nach-links-Layout), bekommt einen
Sprachknopf, der die GANZE Seite umstellt, und einen Erklärkasten „So funktioniert es“ in allen drei
Sprachen. Verbindlich ist `CONTRACT.md` in diesem Ordner; lies ihn vollständig, dazu `i18n.js` und `i18n.css`
(Referenzdateien: `i18n.js` unverändert als `js/i18n.js` ins Projekt, `i18n.css` ans Ende der
`css/style.css`). Lies dann das Projekt selbst: `index.html`, `css/style.css`, alle `js/*.js`, die Tests,
`package.json`.

## Vorarbeit eines abgebrochenen Laufs

Ein früherer Lauf wurde nach wenigen Minuten abgebrochen. Im Projektordner können angefangene Änderungen
liegen (`git status`, `git diff`; bei GameOfLife ohne Git: Änderungsdatum der Dateien). Sieh sie dir an,
übernimm, was dem Vertrag entspricht, und stelle alles fertig. Halbfertiges, das nicht passt, darfst du
verwerfen (`git checkout -- <datei>`), aber nur im eigenen Projektordner.

## Was fertig sein muss

1. Alle sichtbaren Texte (HTML, per JavaScript gesetzte Texte, Tooltips, `aria-label`, Platzhalter,
   Select-Optionen, Vorlagen-/Preset-Namen, Status- und HUD-Texte, Texte auf dem Canvas, „Über“-Abschnitt,
   Fußzeile) in de/en/ar über `js/lang.js` und `I18n`. Kein deutscher Rest bei en/ar.
2. Umschalter DE | EN | AR in der Kopfzeile; Wechsel ohne Neuladen und ohne Verlust des Zustands;
   `?lang=ar` in der Adresse öffnet direkt arabisch.
3. Arabisch: Seite gespiegelt (`dir=rtl`), Zeichenfläche nicht gespiegelt, Formeln/Zahlen/Regler links nach
   rechts, nichts läuft über.
4. Erklärkasten nach Vertrag Abschnitt 3 in allen drei Sprachen. Arabischer Wortlaut aus
   `C:\dev\Portfolio-Altahhan\algorithms-ar.html` (Abschnitt mit der genannten `id`), englischer aus
   `algorithms-en.html` (gleiche `id`); beide an die echten Bedienelemente der Demo anpassen. Deutsch
   inhaltsgleich, einfach und klar.
5. Tests: `node --test` grün, neuer `test/lang.test.js` nach Vertrag Abschnitt 4.
6. Sichtprüfung mit Edge ohne Fenster in de, en und ar nach Vertrag Abschnitt 4. Die Bilder wirklich mit
   dem Read-Werkzeug ansehen und Mängel beheben. Den Server danach beenden.

## Regeln

- Nur den eigenen Projektordner anfassen. Kein Push. Wenn das Projekt ein Git-Repository ist: am Ende EIN
  lokaler Commit; die Commit-Nachricht endet mit der Zeile
  `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- Die Browser-Werkzeuge der Sitzung (`mcp__Claude_Browser__*`, `preview_start`) NICHT benutzen; andere
  Aufträge laufen gleichzeitig und teilen sich diesen Browser.
- Kein Python (`python3` fehlt auf dem Rechner); für Skripte `node` verwenden.
- Bash-Heredocs verschlucken auf diesem Rechner Backslashes: Dateien mit dem Write-/Edit-Werkzeug anlegen.
- Übersetzungen sorgfältig: Arabisch in klarem Hocharabisch, mathematisch korrekt, westliche Ziffern.
- Keine weiteren Agenten starten.

## Bericht am Ende (kurz, auf Deutsch)

Geänderte/neue Dateien, Zahl der Wörterbuch-Schlüssel, Testergebnis in Zahlen, was du in den drei
Screenshots gesehen hast, Commit-Hash, bekannte Lücken und Stellen, bei denen du unsicher bist (vor allem
arabische Fachbegriffe). Nichts beschönigen.
