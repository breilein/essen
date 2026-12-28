# Unser Wochenmenü – v0.1.0

Private Haushaltsanwendung zur wöchentlichen Planung des warmen Mittagessens.
Die erste Version enthält einen Wochenplan, eine einfache Gerichtesammlung, das Vier-Portionen-System mit verknüpftem Aufwärmtag, lokale Speicherung und JSON-Sicherungen.

## Start

- Für eine lokale Ansicht ZIP entpacken und `index.html` öffnen. Die Browser können Dateizugriff und lokalen Speicher unterschiedlich behandeln. Zuverlässiger: im entpackten Verzeichnis `python3 -m http.server 8000` starten und http://localhost:8000 öffnen.
- Für GitHub Pages die Dateien im öffentlichen Repository in dessen Wurzel ablegen, unter Settings → Pages → Deploy from a branch → main / (root) bereitstellen. Die PWA wird über die HTTPS-Adresse installiert.
- In der PWA „Daten & App“ für Sicherung/Import öffnen. Import ersetzt den Datenstand erst nach Bestätigung. Vorher sichern. Es findet noch keine automatisierte Synchronisierung statt.
- Bei einer späteren Bereitstellung unter einer anderen Webadresse entsteht ein eigener Browser-Speicher. Eine zuvor lokal exportierte Sicherung kann dort importiert werden.

## Projektstruktur

`index.html` enthält die Oberfläche, `css/app.css` das Design, `js/core.js` die Daten- und Kalenderlogik, `js/app.js` die Bedienlogik. Manifest, Service Worker und Icons bilden die PWA-Basis. Keine externen Laufzeitbibliotheken.

## Planung

Standard: vier Portionen, auf Wunsch Folgetag als verknüpfter Aufwärmtag. Bereits belegte Tage werden niemals automatisch überschrieben. Änderungen am Kochtag aktualisieren beziehungsweise entfernen den verknüpften Aufwärmtag; manuell unabhängige Einträge bleiben erhalten. Die Logik funktioniert auch am Wochen- und Jahreswechsel.

Vier Beispielgerichte dienen ausschließlich als Startdaten; Du kannst sie ändern oder löschen. Es werden keine Beispielwochen automatisch eingetragen.

## Nächste Phasen

Rezeptverwaltung mit Mengen und Zutaten, Suche und Quellen, Inspiration, Einkaufsliste / Bring!-Test, gemeinsame Google-Drive-Synchronisation, Bewertungen und Statistik. Die persönlichen Daten gehören NICHT in das öffentliche GitHub-Repository. JSON-Sicherungsdateien nicht dort hochladen.

## Tests

`node --test tests/core.test.cjs` prüft die Kalender- und Planlogik.
