# A11.1 · Performance-Basislinie (v1.1.3, 31.12.2026)

## Umfang

Nur Diagnose, reproduzierbare Testdaten und CI. Kein produktiver Datenzugriff, keine Änderung an App-, Daten- oder Service-Worker-Version, keine Änderung der gemeinsamen Datei. Die Mediane sind Vergleichswerte, keine Gerätezusagen. A11.2–A11.5 sind getrennte Umsetzungsschritte.

`benchmarks/fixture.cjs` erzeugt synthetische, deterministische und durch die produktive Validierung geprüfte Daten: standardmäßig 500 Rezepte mit 10 Zutaten, 7 Textschritten, Importquittungen, Bewertungen und Favoriten. Je Kalendertag drei protokollierte Änderungen (Kochtag samt Aufwärmtag, Einkaufsstatus, Kochbestätigung bzw. Zusatzartikel und Bewertung); vereinzelt bleiben alte Einkaufswochen erhalten. Rezeptgrundbestand in 50er-Chargen, eine künftige Planung am Ende. 3650 Tage sind ungefähr zehn Jahre. Das ist eine bewusst moderate Nutzungshypothese, keine Messung des Haushalts.

## Wiederholen

- `node --test tests/*.test.cjs` prüft die synthetischen Testdaten, die korrekte Rekonstruktion einer kleinen Stichprobe und die vorhandene Lesegrenze.
- `TZ=Europe/Berlin node benchmarks/performance.cjs` misst 30, 365, 3650 Tage (ggf. mehrere Minuten); alternativ `PERF_DAYS=30,365 PERF_RECIPES=500 node benchmarks/performance.cjs`. Ausgabe: JSON pro Szenario. Gemessen wird die echte Logik samt JSON-Transportkopie, Dekodierung, Protokoll-Replay und Prüfsumme über eine simulierte API; keine echte Google-Netzwerklatenz. Lokales Lesen/Schreiben verwendet einen Speicherersatz (Median von 5 Durchläufen). Kein künstlich festgelegter Zeit-Grenzwert in CI.
- Browser wie in der bestehenden CI installieren und `node benchmarks/browser.cjs` ausführen (optional `CHROMIUM_PATH`). Mobile 393×852, echte Chromium-DOM-Operationen mit synthetischer lokaler Projektion, keine externe API, keine CPU-Drosselung. Browserstart/DOM-Zeit und synchroner Handler-Aufwand getrennt; keine Messung auf Android-Hardware. Speicherkapazitätsfehler werden explizit ausgegeben. Kein Fixture wird in den App-Cache aufgenommen.

## Ursachen

1. **Gesamtprotokoll:** `google-sync.js` liest A1:AO komplett; `sync-engine.js` rekonstruiert bei jedem Abgleich von Anfang an und berechnet die Prüfsumme. Beim Schreiben wird erneut gelesen. Jede akzeptierte Änderung ruft in `sync-core.js` slots/fromSlots mit vollständiger Datenvalidierung auf. Damit wächst die Arbeit sowohl mit der Ereigniszahl als auch mit dem Datenbestand.
2. **Lokale Speicherung:** `storage.js` serialisiert aktuellen Datenbestand und die Synchronisationsbasis zusammen (oft weitgehend identisch); lokale Validierung, Kopieren und Vergleich laufen synchron. Eine JSON-Nutzlast in UTF-8 ist nicht gleich der tatsächlichen Browser-Quota; Codeeinheiten separat erfassen.
3. **Oberfläche:** `renderAll` erstellt auch versteckte Gerichts-, Inspirations- und Historienansichten neu. Alle gefilterten Rezeptkarten werden gebaut, selbst wenn nur einige sichtbar sind. Historie begrenzt bereits die dargestellte Anzahl, durchsucht aber alle Einträge. Vorschläge verwenden bereits Kategorie-Caching, durchsuchen trotzdem Historie und planen zwei Tage mit mehreren Kandidatengruppen.
4. **Grenze:** 12.000 lesbare Ereignisse, Schreibreserve ab 11.980. Mit 10 Ereignissen/Tag und 11 initialen bzw. abschließenden Ereignissen wird die Schwelle nach rund 1196 Tagen (3,3 Jahren) erreicht. Bei 3/Tag ergeben 3650 Tage 10.961 Ereignisse. Eine steigende Grenze alleine löst weder Replay-Kosten noch Speicherprobleme.
5. Alte Daten löschen erzeugt im heutigen Format weitere Ereignisse; es verkleinert nicht das gemeinsame Protokoll und kann sogar kurzfristig zusätzliche Arbeit erzeugen.

## Erste lokale Messwerte (Node 24.24.0, Linux x64)

| 500 Rezepte | 30 Tage | 365 Tage |
|---|---:|---:|
| Ereignisse | 101 | 1.106 |
| Protokoll-JSON (UTF-8, MB dezimal) | 1,20 | 1,54 |
| Lokaler JSON-Bestand (UTF-8, MB dezimal) | 1,95 | 2,10 |
| Vollständiges Einlesen/Replay (ein Durchlauf) | 1,08 s | 14,83 s |
| Lokales Speichern (Median, RAM) | 45,9 ms | 74,9 ms |
| Zwei nicht aufeinanderfolgende Vorschläge (Median) | 102 ms | 130 ms |
| Rezeptfilter + Sortierung (Median) | 1,3 ms | 2,7 ms |

Testlauf auf gemeinsam genutzter Ausführungsumgebung, keine isolierte CPU/Praxislatenz. Das Größenverhältnis stützt die Priorisierung, nicht eine Garantie für absolute Zeiten. Vollständiger Langzeitlauf und Browser-CI separat auswerten.

## Konsequenzen für A11.2–A11.5 (Vorschlag, noch nicht implementiert)

- A11.2: validierter Checkpoint mit Generation, Revisionen, Importquittungen, Konflikt- und Empfangsbestätigungslogik; Lesen nur neuer Ereignisse mit überprüfbarem Anschluss an den bekannten Stand. Keine Zeilen im bestehenden Protokoll manuell entfernen. Erst mit zwei aktuellen Geräten, bestätigten Warteschlangen, geprüfter Sicherung, koordinierter Umschaltung und getesteter Wiederherstellung. Neue Änderungen während einer Wartung bzw. Reconnect alter Clients müssen sicher abgefangen werden. Ziel: erneuter Abgleich unabhängig vom Alter des archivierten Protokolls (bei gleichem aktiven Bestand).
- A11.3: nach Freigabe Aufbewahrung 12 Monate Kochhistorie, 3 Monate vergangene Pläne, 4 Wochen abgeschlossene Einkaufsdaten, Rezepte/Präferenzen/Importquittungen dauerhaft. Aufwärmverknüpfungen am Stichtag, offene Zusatzartikel, unbestätigte Änderungen und Konflikte schützen. Historische Kennzahlen ggf. separat und korrekt weiterführen statt still verfälschen.
- A11.4: nur aktive Ansicht aktualisieren, Suchindex und bedarfsgerechte Kartendarstellung, redundante Validierungen/Speicherung reduzieren; IndexedDB erst nach Quota-Messung bzw. bei gebotenem Bedarf.
- A11.5: wiederholbare Vorher/Nachher-Benchmarks mit identischen Fixtures, zwei simulierte Geräte inklusive Offline, Antwortverlust, verspätete alte Clients, Konflikt und Wiederherstellung. Reale Geräte/Google-Abnahme separat. Keine Änderung der bestehenden Google-Datei ohne Freigabe.

Keine Löschung oder Migration Bestandteil von A11.1.
