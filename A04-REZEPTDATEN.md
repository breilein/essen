# A04 – Gerichtesammlung und Datenmodell

Stand: 28.12.2026 · App v0.3.0 · Datenmodell 2 · Praktische Geräteabnahme durch den Nutzer bestätigt. A05a ändert anschließend Bewertungen/Favoriten und entfernt die beiden Vorkoch-/Einfriermerkmale; siehe [A05a](A05A-SYNCHRONISATION.md).

## Umfang

Unter Gerichte kann ein neues Rezept schnell mit Namen (Pflichtfeld) angelegt werden. Kategorie und Basisportionen haben Standardwerte. Weitere Angaben sind optional und können später ergänzt werden:

- Kategorie (bestehende Kategorien bleiben erhalten, ergänzt um Vegan, Reis & Getreide, Kartoffeln, Salat), Stichwörter, Suche nach mehreren Begriffen auch in Zutaten und Quellen, Filter nach Kategorie/Vorkochen/Einfrieren.
- Basisportionen 1–24, getrennte aktive Zeit und Gesamtzeit; aktive Zeit höchstens Gesamtzeit, sofern beide bekannt sind.
- Bis zu 100 Zutaten mit Name, optionaler positiver Dezimalmenge (Komma oder Punkt, bis zu sechs Nachkommastellen) und optionaler Einheit. Häufige Einheiten als Vorschläge, eigene Einheiten möglich. Fehlende Mengen sind unbekannt, nicht null Gramm. Eine völlig leere Zutatenzeile wird ignoriert.
- Eigene Zubereitungsnotizen, Quelle/Kochbuch, Seite/Fundstelle, http(s)-Rezeptlink. Bestehende Freitextquellen bleiben unverändert, auch wenn dort schon Seiten oder Links notiert waren.
- Vorkochen und Einfrieren als unabhängige Kennzeichnungen, keine automatische Beurteilung der Haltbarkeit.

Portionsberechnung: Zielmenge = Basismenge × gewünschte Portionen / Basisportionen. Die Rezeptvorschau und die Zutatenliste im Kochtag zeigen die skalierten Werte; sie verändern die gespeicherten Basismengen nicht. Standard-Kochtag bleibt vier Portionen, auch wenn das Rezept ursprünglich für zwei Personen notiert ist. Die angezeigten Werte werden auf höchstens sechs Nachkommastellen gerundet, Werte darunter als kleiner als 0,000001 angezeigt. Unbekannte Mengen bleiben unbekannt. Kompatible Einheiten zusammenrechnen, Vorräte und Einkaufsliste folgen erst in A06.

## Datenmodell und Migration

Das Modell enthält `{version:2, recipes:[…], plan:{…}}`. Die bestehenden Rezept-IDs und der Wochenplan bleiben unverändert. Rezeptfelder:

| Feld | Inhalt |
|---|---|
| id, name, category | bestehende Identität, Bezeichnung, Hauptkategorie |
| minutes, activeMinutes | Gesamtzeit bzw. aktive Zeit in Minuten oder null |
| basePortions | Bezugsportionen der gespeicherten Zutaten, Vorgabe 4 |
| ingredients | geordnete Liste aus {name, amount, unit}; amount ist positive Zahl oder null |
| tags | Stichwörter, maximal 20, ohne doppelte Einträge |
| source, sourcePage, sourceUrl | bisherige Freitextquelle, Fundstelle und optionaler Weblink |
| notes | eigene Notizen und Zubereitung |
| makeAhead, freezable | zwei unabhängige Ja/Nein-Merkmale |

V1-Sicherungen und bestehender lokaler v1-Speicher werden validiert und beim Lesen in das neue Modell erweitert. Keine automatische Zutatenschätzung. Die frühere einzelne Zubereitungszeit wird als Gesamtzeit übernommen; aktive Zeit bleibt unbekannt. Basisportionen werden auf vier gesetzt, bis ein Rezept individuell ergänzt wird. Speicher-Schlüssel bleibt `unser-wochenmenue-v1`; der Dateninhalt enthält die Schemaversion. Es gibt keine automatische Änderung des ursprünglichen Speicherwertes beim ersten Öffnen; die Migration wird bei erfolgreicher Speicherung dauerhaft. Export verwendet das neue Modell; V2-Sicherungen lassen sich nicht mit einer alten V0.2-Anwendung importieren. Vor Aktualisierung reguläre JSON-Datensicherung erstellen und aufbewahren. Nicht auf eine alte App-Version zurückwechseln, ohne eine passende ältere Sicherung zu besitzen.

Ungültige oder unbekannte Versionen, doppelte IDs, falsche Mengen und ungültige Verknüpfungen bleiben vom Import ausgeschlossen. Die vorhandenen Mechanismen für Speicherkonflikt, Quota-Fehler, Rettung beschädigter Rohdaten und bestätigten Import werden weiterverwendet.

## Praxistest A04

1. Vor dem Update auf beiden Geräten vorhandene Daten extern sichern. Nach Merge und Pages-Veröffentlichung „Daten & App“ → „Auf Aktualisierung prüfen“, v0.3.0 übernehmen.
2. Bestehende Gerichte und Wochenpläne prüfen. Ein eigenes Beispielgericht mit genau zwei Basisportionen anlegen, etwa Kartoffeln 400 g und Öl 0,5 EL, optional Gewürze ohne Mengenangabe.
3. Die Portionsvorschau auf vier stellen: 800 g Kartoffeln und 1 EL Öl; Basisdaten bleiben unverändert. Einmal mit sechs Portionen prüfen.
4. Eine Quelle, Seite, eigenen Rezeptlink, Tags und Vorkoch-/Einfriermerkmal ergänzen. Speichern, per Zutat/Stichwort suchen und Filter ausprobieren.
5. Dasselbe Gericht im Wochenplan auswählen (Vorgabe 4 Portionen), unter „Zutaten für geplante Portionen“ Mengen prüfen. Folgetag-Aufwärmen darf die Zutaten nicht erneut als Kochmenge anzeigen.
6. Rezeptsammlung offline öffnen, bearbeiten und nach erneutem Start überprüfen. Sicherung exportieren; alte eigene Sicherungen bleiben importierbar. Import in ein tatsächlich genutztes Gerät erst nach vorheriger Sicherung.
7. Rückmeldung zu Eingabefeldern/Kategorien und Bedienkomfort, möglichst anhand von zwei oder drei eigenen typischen Gerichten.

A03 wurde auf den beiden Google-Konten erfolgreich nachgewiesen. A04 bleibt produktiv lokal, die A03-Testseite unverändert. Keine erneute Cloud-Einrichtung erforderlich. In A05 wird eine echte gemeinsame Datei mit den neuen Daten erstellt; die A03-Testtabelle wird nicht dafür zweckentfremdet. A05 muss auch die Konflikte bei gleichzeitiger Bearbeitung und die Frage der ersten Datenzusammenführung mit zwei bereits lokal gepflegten Sammlungen lösen.
