# v1.1.9 – Online-Rezepte statt doppelter Inspiration (31.12.2026)

- „Meine Gerichte“ bleibt die persönliche, gemeinsam synchronisierte Sammlung. Der zusätzliche Reiter „Online-Rezepte“ ersetzt die Inspiration mit den drei statischen 80/30/50-Zählern sowie der „Nur noch nicht gespeicherte Ideen“-Checkbox.
- Die 30 ursprünglichen GPT-Vollrezepte werden nicht mehr angeboten; vorhandene persönliche Kopien, Daten und IDs bleiben unverändert. Historische Katalogdefinitionen bleiben zur Kompatibilität und für Tests erhalten. Keine automatische Übernahme oder Löschung.
- Der Online-Reiter zeigt ausschließlich die noch nicht mit Zutaten in der Sammlung vorhandenen Online-Verweise (50 Ausgangslinks). Abgleich per stabiler Katalog-ID oder kanonischer Quell-URL (inklusive Tracking-Parameter und Chefkoch-ID); bei mehreren Treffern genügt ein Eintrag mit Zutaten, um den Link auszublenden. Ein manuell gespeicherter Verweis ohne Zutaten bleibt als „Bereits gemerkt · Zutaten ergänzen“ sichtbar. Unterschiedliche URLs mit ähnlichem Gerichtsnamen werden nicht automatisch gleichgesetzt; die Import-Dublettenprüfung bleibt bestehen.
- Suche und Quellen-/Gruppenfilter sind erhalten. Zähler beziehen sich auf offene Online-Rezepte, nicht auf den Gesamtkatalog. Änderungen bzw. Synchronisation werden beim Anzeigen der Ansicht berücksichtigt.
- Checkboxen erlauben bis zu fünf Links pro ChatGPT-Auftrag. Bei Filteränderung wird die Auswahl geleert, bei veränderten Daten werden nicht mehr offene Links entfernt. Jeder Link bekommt eine eigene Import-ID und einen eigenen Datensatz im gemeinsamen JSON-Paket. Einzelaufbereitung, Original öffnen und bewusstes Merken bleiben verfügbar. Der Auftrag nutzt die bestehende automatische Zwischenablage und Tab-Öffnung; gegebenenfalls manuell einfügen. Unzugängliche Links nicht erfinden.
- „Fertiges Rezeptpaket importieren“ führt direkt zur bestehenden Vorschau. Die 50 Online-Verweise enthalten bewusst keine lokal gespeicherten Zutaten und Anleitung; sie sind erst nach Aufbereitung als vollständiges Paket importierbar. Kein Scraping und kein neuer Dienst. Prüfung und Übernahme bleiben bewusst; einen gemerkten Verweis bei Bedarf über „Vorhandenen Verweis ergänzen“ vervollständigen.
- App- und SW-Version 1.1.9, Schema 10, bestehende Google-Datei und Freigaben unverändert.

## Geräteabnahme
1. JSON-Sicherung anfordern und App auf beiden Geräten aktualisieren.
2. Unter Gerichte nur „Meine Gerichte“ und „Online-Rezepte“ sehen. Keine ursprüngliche Direktübernahmeliste; alte gespeicherte Gerichte weiterhin suchen/öffnen.
3. Online zwei bis fünf noch offene Links auswählen, ChatGPT öffnen: Auftrag und Paket enthalten getrennte Links/Import-IDs. Quellen/Portionen/Zutaten in der Vorschau prüfen, bewusst übernehmen.
4. Zur Online-Liste zurück: übernommene Links mit Zutaten fehlen, gemerkte Links ohne Zutaten bleiben sichtbar. Zweites Gerät abgleichen; derselbe Bestand und Zähler.
5. Einzel-GPT-Aufbereitung, Original öffnen, Paketimport und Offline-Zugriff prüfen.
