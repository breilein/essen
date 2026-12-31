# A11.4 · Schnelle Ansichten und lokaler Speicher (v1.1.7)

## Änderungen

- Beim Start nur die Wochenübersicht aufbauen. Rezepte, Inspiration, Einkauf und Kochverlauf werden beim Öffnen aktuell berechnet. Beim Speichern wird nur die sichtbare Ansicht aktualisiert. Unveränderte reine Synchronisationsbestätigungen lassen die Karten bestehen; offene Vorschläge werden weiterhin auf Änderungen geprüft.
- Rezeptindex pro akzeptiertem Datenstand: Zutaten, Namen, Stichwörter, Zubereitung, Quellen und Kategorien bleiben durchsuchbar. Die Suche und Sortierung umfassen weiterhin **alle** Rezepte, nicht nur sichtbare Karten. Kochstatistik und ID-Zugriffe werden wiederverwendet.
- Zunächst bis zu 60 Karten, weitere jeweils 60 über „Weitere Gerichte anzeigen“. Die vollständige Trefferzahl bleibt sichtbar. Weitere Karten werden angehängt, vorhandene Elemente bleiben bestehen; Fokus geht zur ersten neuen Karte. Such- oder Filterwechsel beginnen wieder mit den ersten 60 Treffern.
- Kleine Statusinformationen statt Kopien des gesamten Synchronisationsbestands; Konflikt- und Importmetadaten aus der bereits validierten Projektion. Dieselbe Projektion wird für die Konsistenzprüfung genutzt, statt sie in der lokalen Speicherung zweimal zu erzeugen. Keine Abkürzungen bei der Prüfung oder Konfliktlogik. Der separate Prüfvorgang der Altdatenbereinigung bleibt bestehen. Nach bestätigter Bereinigung normaler Abgleichrhythmus statt sofortigem Wiederholungsabruf; bei noch offenen Änderungen weiterhin rascher Retry.

## Grenzen und Sicherheit

Schema 10, Speicherformat, Google-Datei, Rezept-/Planungsdaten, Warteschlangen, Sicherung und Offline-Funktion bleiben unverändert. Kein IndexedDB-Wechsel: Die bisherige synthetische Quota-Messung begründet noch keine zusätzliche Migration. Der lokale Speicher enthält weiterhin bestätigte Basis und aktuellen Bestand; große Schreibvorgänge können weiterhin Zeit kosten. Das Protokoll wird weiterhin vollständig geprüft. Keine echten privaten Daten in den Tests.

## Prüfung und Abnahme

Node-Tests prüfen Gleichwertigkeit des Suchindexes und gesicherte Metadaten nach erfolgreichen und gescheiterten lokalen Schreibvorgängen. Die Chromium-Belastungsprobe prüft 500 Rezepte, 30 bzw. 3650 Tage, 0 Rezeptkarten beim Start, 60 nach Öffnen, 120 nach Nachladen, Suche nach dem letzten Rezept, unveränderte Karten bei Rückkehr und vollständige Suchtreffer bzw. Vorschlagsfunktion. Laufzeitwerte sind CI-Messungen, keine Gerätemessung. Die bisherigen Browser-, Offline- und Zwei-Geräte-Tests bleiben bestehen.

1. Vor dem Update auf beiden Geräten eine JSON-Sicherung erstellen.
2. PR erst nach erfolgreicher CI mergen, Pages abwarten, beide Geräte auf v1.1.7 aktualisieren.
3. Wochenplan, Gerichte (Suche nach einem späten Treffer, Filter, weitere Karten), Einkauf und Kochverlauf öffnen; auch einen Favoriten ändern und am anderen Gerät abgleichen. Offline starten und eine Suche durchführen.
4. A11.5 (Abschlussmessung) erst nach Praxisfreigabe. Dort identische Vorher-/Nachher-Fixtures, echte Geräte soweit möglich, langfristige Speichergrenzen und Restrisiken dokumentieren.
