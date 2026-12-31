# Unser Wochenmenü – Phasen- und Entwicklungsplan

Stand: 30.12.2026 · A01–A04 erfolgreich abgenommen; A05a v0.4.0 zusammengeführt und vom Nutzer für A05b freigegeben; A05b v0.5.0 zusammengeführt; Komfortkorrekturen v0.5.1 und v0.5.2 in PR #7 zusammengeführt, Pages veröffentlicht und A05b durch den Nutzer freigegeben; A06 v0.6.0 (PR #8) zusammengeführt, veröffentlicht und grundsätzlich abgenommen; A07 v0.7.0 (PR #9) veröffentlicht; Nutzer bestätigte offiziellen Rezept-URL-Import am Smartphone, System-Teilen von Text funktioniert nicht. v0.7.1 mit Zutaten-Direktbearbeitung und temporärer Drive-Übergabedatei (PR #10) zusammengeführt und vom Nutzer praktisch bestätigt; A08 v0.8.0 (PR #11) zusammengeführt und vom Nutzer praktisch bestätigt; Erweiterung v0.8.1 mit 30 vollständigen schnellen Rezeptvorschlägen zusammengeführt; Komfort v0.8.2 vom Nutzer zur Umsetzung freigegeben, Abnahme ausstehend. A03: Google Drive/Sheets mit Picker-Freigabe auf zwei Konten erfolgreich praktisch erprobt.

## Ziel und Rahmen

Private Essensplanung für zwei Personen mit gemeinsamem Wochenplan, Gerichtesammlung, Einkaufsvorbereitung und Bewertungen. Standard: vier Portionen für zwei Tage, Aufwärmtag flexibel, Restaurant-/Einladungstage möglich. Mobiloptimierte PWA auf GitHub Pages; HTML/CSS/JavaScript, keine zusätzlichen kostenpflichtigen Dienste. Persönliche Nutzungsdaten werden nicht im öffentlichen Repository gespeichert. Offline-Nutzung und JSON-Datensicherung bleiben erhalten. Bring! bleibt die eigentliche Einkaufs-App. Google Drive/Sheets ist nach erfolgreichem A03-Praxistest der gewählte gemeinsame Datenspeicher für A05.

## Vorgehen

Ein Meilenstein entspricht einem in sich abgeschlossenen Entwicklungspaket und in der Regel einem Pull Request. Für größere Datenimporte oder technische Integrationen sind mehrere kleine PRs innerhalb eines Meilensteins möglich. Keine automatische Zusammenführung. Vor jedem nächsten Paket: Tests, nachvollziehbare Änderungsübersicht, erforderliche Entscheidungen oder manuelle Schritte und Freigabe. Datenmodellversion, Migration und Rückfalllösung bei Änderungen mitführen. Keine produktiven Geheimnisse, personenbezogenen Daten oder JSON-Sicherungen im Repository.

| Phase | ID | Meilenstein | Ergebnis / Abnahme | Mitwirkung |
|---|---|---|---|---|
| Grundlage | A01 | Version 0.1 ins Repository übernehmen | Initialisierung, erster PR mit Wochenplan, 4-Portionen-System, einfacher Gerichtesammlung, lokaler Speicherung, Sicherung und PWA-Basis | PR prüfen und zusammenführen |
| Grundlage | A02 | PWA bereitstellen und absichern | GitHub Pages, mobile Installation, Offline-Start, Wochenwechsel, Wiederherstellung aus Sicherung, automatisierte Tests; sinnvolle Branch-Regeln | Pages aktivieren, auf beiden Smartphones testen, Branch-Regeln bestätigen |
| Daten und Zusammenarbeit | A03 | Synchronisationsverfahren erproben | Kleiner Test mit nicht vertraulichen Beispieldaten; Google Drive als Favorit, ggf. Vergleich mit einem schlanken alternativen Verfahren. Zugriffsrechte, Anmeldung, Kosten, Konflikte, Offline-Rückfall bewerten | Bei Bedarf Google-Projekt/Konto freigeben, gemeinsam über die Speicherlösung entscheiden |
| Daten und Zusammenarbeit | A04 | Gerichtesammlung und Datenmodell | Basisportionen, strukturierte Zutaten (Mengen/Einheiten), aktive/Gesamtzeit, Kategorien/Tags, Quellen/Buchseiten, Vorkochen/Einfrieren, Suche, Rezepteditor; Migration der v0.1 | Felder und Kategorien anhand weniger eigener Beispielrezepte bestätigen |
| Daten und Zusammenarbeit | A05a | Gemeinsame Nutzung auf beiden Geräten | Produktive Google-Sheets-Synchronisation, gemeinsame Datei, sichere Erstzusammenführung, Änderungsabgleich, Konflikte, Offline-Strategie; gemeinsamer Favorit, getrennte Bewertungen 1–10 (bisherige Vorkoch-/Einfriermerkmale entfallen) | Beide Geräte verbinden, parallele Änderungen, Offline-/Wiederverbindung an beiden Geräten testen |
| Daten und Zusammenarbeit | A05b | Komfortabler Rezeptimport | Einzel- und Sammelimport aus ChatGPT: Link, Foto, PDF, Text; vorgeschlagener separater Rezepteingang in derselben privaten Google-Tabelle mit bestätigter Übernahme, Zwischenablage als Fallback, Duplikatprüfung | Schreibzugriff auf bestehende Datei bestätigt; neue Vorschläge, Ein-Klick-Verbindung und praktische Übernahme auf beiden Geräten testen |
| Einkauf | A06 | Automatische Wochen-Einkaufsliste | Portionenskalierung, identische Zutaten mit kompatiblen Einheiten addieren, Aufwärmtag nicht doppelt zählen, Vorräte abwählen, Zusatzartikel und Kopierexport | Beispielwoche mit realen Mengen prüfen |
| Einkauf | A07 | Bring!-Anbindung | Offizielle Import-/Teilen-Möglichkeiten mit Testdaten erproben; sofern belastbar, komfortable Übergabe, ansonsten zuverlässiger Kopierexport. Inoffizielle Schnittstellen nur nach gesonderter Entscheidung; keine Passwörter im Frontend | Übertragung in die eigene Bring!-Liste testen; Variante auswählen |
| Inhalte | A08 | Inspiration und Rezeptsammlung ausbauen | Suchbare Inspirationsansicht; ca. 50 ausgewählte kostenlose Rezeptverweise in überschaubaren Gruppen; eigene Kochbuchrezepte, Cookit, Weblinks, eigene Kreationen. Keine vollständigen fremden Rezepttexte/-fotos im öffentlichen Repository | Quellen/Filter bewerten, persönliche Gerichte ergänzen; Auswahl freigeben |
| Komfort | A09 | Bewertungen, Wünsche und Historie | Aufbauend auf Favoriten und Bewertungen aus A05a: Wünsche, Notizen, gekochte Mahlzeiten separat vom Plan bestätigen; Historie/Statistik aus tatsächlichen Zubereitungen | Bewertungslogik, Ansichten und Favoriten testen |
| Komfort | A10 | Intelligente Vorschläge und Abschluss | Regelbasierte, nachvollziehbare Wochenvorschläge nach Vorlieben, letzter Zubereitung, Saison, Aufwand, Abwechslung, Restetagen; PWA-/Sync-/Datensicherungs-Gesamttest; v1.0 | Mehrwöchiger Alltagstest, letzte Abnahme |

A03: [Machbarkeitsprüfung und Live-Ergebnis](A03-SYNCHRONISATION.md).
A04: [Rezeptdatenmodell und Abnahme](A04-REZEPTDATEN.md).
A05a: [Produktive Einrichtung und Abnahme](A05A-SYNCHRONISATION.md).
A05b: [Rezeptimport und Abnahme](A05B-REZEPTIMPORT.md).
A06: [Einkaufsliste und Abnahme](A06-EINKAUFSLISTE.md).
A07: [Bring!-Übergabe und Abnahme](A07-BRING.md).
A08: [Inspiration, Quellen und Abnahme](A08-INSPIRATION.md).

## Entscheidungspunkte

- A02: öffentliche GitHub-Pages-Web-App, ausschließlich Programmcode öffentlich; keine private Datendatei im Repo.
- A03: Google Drive / Sheets gewählt; Google Picker für die einmalige Dateiautorisierung des zweiten Kontos. Geräteübergreifendes Lesen/Schreiben bestätigt. Live-Konflikt-/Offline- und Komforttests folgen erneut in A05. Manueller JSON-Austausch bleibt Rückfalllösung. Keine kostenpflichtige Datenbank ohne ausdrückliche Zustimmung.
- A04: wenige Pflichtfelder für schnelle Erfassung; strukturierte Zutaten nur dort zwingend, wo die Einkaufsliste automatisch berechnet werden soll.
- A05a: Bei paralleler Bearbeitung dürfen Änderungen nicht stillschweigend verloren gehen. Gemeinsamer Favorit und zwei unabhängige Bewertungen vorgezogen, Vorkochen/Einfrieren entfernt. A05b: keine direkte Bearbeitung des Ereignisprotokolls durch ChatGPT; separater validierter Rezepteingang, Bestätigung und Kopierfallback. Komfortkorrektur: gemerktes Google-Konto (nur lokale E-Mail, kein Token), direktes Verbinden und automatische Anzeige offener Vorschläge, dauerhaft dieselbe Datei.
- A06: Liste automatisch aus Kochtagen der gewählten Woche (ab v0.7.0 nur heute und später); gemeinsame Vorratsmarkierung je Zutaten-/Einheitenkombination mit Menge, Zusatzartikel separat; bestehende Google-Datei. Klartext-Kopierexport, keine direkte Bring!-Integration.
- A07: Bring! dokumentiert keine öffentliche Einkaufslisten-API. Nutzer bestätigte statischen URL-Import am Smartphone; Text-Teilen verworfen. v0.7.1 nutzt nach ausdrücklicher Nutzerentscheidung temporäre separate Google-Drive-HTML-Dateien mit Linkfreigabe ausschließlich für aktuelle Artikel und Mengen. Ursprünglich fiktiver Drive-Importtest vor tatsächlichen Übergaben, ab v0.9.3 auf Nutzerwunsch entfernt; Freigabe und Löschung bewusst bestätigen, Bereinigung bei laufender App/erneuter Anmeldung; keine Veröffentlichung der gemeinsamen Tabelle, keine Zugangsdaten, keine inoffizielle Schnittstelle. Live-Drive-Import vom Nutzer bestätigt. Wochenbezogene Einkaufsartikelanpassungen werden separat synchronisiert; Rezeptdaten bleiben unverändert.
- A08: 50 öffentlich zugängliche Titel/Links in sieben Gruppen, durchsuchbar und filterbar, vom eigenen Bestand getrennt. Nur bestätigte Verweise werden mit bestehenden Rezeptfunktionen gespeichert und synchronisiert. Erweiterung v0.8.1: zusätzlich 30 original formulierte vollständige GPT-Rezeptvorschläge mit Zutaten, vier Portionen, geschätzter Zeit und kurzen Zubereitungsschritten; direkt editierbar, gesonderter Filter und klare Unterscheidung vollständiger Rezepte/Linkmerker. Keine fremden Rezepttexte/-fotos, keine zusätzliche Infrastruktur, Schema 6 unverändert.
- A10: Funktion ohne kostenpflichtigen KI-Dienst aus regelbasierter Logik, externe KI nur optional und nach Entscheidung.

## Abnahme je Meilenstein

1. Änderungen auf getrenntem Branch; bestehende Funktionen erhalten.
2. Automatisierte Tests angemessen erweitern; Testergebnis und nicht prüfbare Punkte benennen.
3. Pull Request mit Ziel, Änderungen, Prüfliste, offenen Entscheidungen und manuellen Aufgaben.
4. Zusammenführung/Freigabe durch den Nutzer.
5. Praxistest der veröffentlichten Version, ggf. Korrektur-PR. Nächsten Meilenstein erst danach starten.

Keine separaten Meilensteine für kleine Designkorrekturen; diese werden mit einem funktionalen Paket oder bei Bedarf als Korrektur zum laufenden Paket umgesetzt.


- A08 Komfort v0.8.2: 121 frei wählbare und durchsuchbare Lebensmittel/Getränke, Kategorie-Icons, gruppierte/alphabetische/manuelle Einkaufsdarstellung mit Griff, zusätzliche Aktionen am Listenende; privates Namensprofil (gleiche Datei), Zutatenstatus, getrennte Filter für Vollrezepte/Links, explizite Vervollständigung vorhandener Rezeptverweise. Lokale Sortierung verändert keine Einkaufsdaten, kein neues Schema, kein neuer Dienst. Vor A09 praktische Freigabe auf beiden Geräten.


- A08 Komfort v0.8.2: nach Merge #13 und erfolgreicher CI/Pages-Veröffentlichung am 29.12.2026 zur Fortsetzung freigegeben.
- A09 v0.9.0: persönliche Wünsche A/B unabhängig vom gemeinsamen Favoriten und den Bewertungen, ausdrücklich bestätigte Kochhistorie (ein Mittagessen je Datum), Korrektur/Entfernung, Häufigkeit/letzte Zubereitung. Schema 7, bestehendes Protokoll und Google-Datei. Umsetzung und Prüfliste: [A09-HISTORIE.md](A09-HISTORIE.md). Praktische Abnahme nach Merge und Pages noch offen. A10 bleibt bis zur Nutzerfreigabe gesperrt.

- A09 Komfort v0.9.1 (30.12.2026): A09 PR #14 zusammengeführt; Nutzer hat das Komfortpaket freigegeben. Tageskarten mit Zutaten/Rezept und Direkteditor, lesefreundliche Zubereitung, Mahlzeiten-/Kategorie-Symbole, lokale Tageselektion im Einkauf, Lebensmittelgruppierung mit sicheren Einheitenteilmengen und unveränderten Speicher-/Sync-Schlüsseln, Update-Hinweis in Einstellungen und Erklärung des Datenabgleichs. Schema 7 unverändert. [Abnahme und Regeln](A091-KOMFORT.md). A10 erst nach praktischer Freigabe.

- A09 Komfort v0.9.2 (30.12.2026): Ergänzung nach Merge von PR #15. Mahlzeitenstatus im Schema 8, dateibezogener Synchronisationskonflikt bleibt bei konkurrierender Änderung desselben Tages sichtbar. Rollierender Einkauf 3/5/7 Tage, 13-Uhr-Grenze, Mahlzeitenfarben, Kurzlink zum Editor und ChatGPT-Auftragsvorbereitung. [Abnahme und Regeln](A092-KOMFORT.md). A10 unverändert erst nach Geräteabnahme und Nutzerfreigabe.

- A09 Komfort v0.9.3 (30.12.2026): Korrektur nach Praxisrückmeldung zu PR #16. Ganze Datumsfläche als Direkteditor, robuster ChatGPT-Zwischenablageimport mit unveränderter Validierung, unmittelbare echte Bring!-Übergabe bei ausdrücklicher Freigabe und unverändertem Dateischutz. Schema 8 bleibt bestehen. [Details](A093-KOMFORT.md). A10 erst nach praktischer Freigabe.

- A09 Komfort v0.9.4 (30.12.2026): kompakter Reservierungsstatus, automatische Vorauswahl importierter JSON-Rezepte mit verständlicher Sperr-/Prüfhinweis-Anzeige und automatische Zwischenablage beim bewussten Klick auf ChatGPT-Aufbereitung. Keine Datenmodelländerung. [Abnahme](A094-KOMFORT.md). A10 erst nach praktischer Freigabe.


- A10 · v1.0.0 (30.12.2026): v0.9.4 praktisch vom Nutzer freigegeben; regelbasierte Wochenvorschläge mit selektiver Vorschau, Alternativen, Zeitlimit und Restetagen, nachvollziehbaren Gründen, Saison-Stichwörtern/-Hinweisen sowie Schutz vorhandener und bestätigter Tage. Datenmodell 8 und private Datei unverändert, Anzeige der bekannten Protokollauslastung ohne automatische Wartung. [Regeln, Grenzen und Abnahme](A10-WOCHENVORSCHLAEGE.md). Merge, Pages, Geräte-/Google-/Bring!-Abnahme und mehrwöchiger Alltagstest separat; Version 1.0.0 ist der technische Abschlusskandidat.

- v1.1.0 · Freigegebene Komfortphase nach A10: rollierende Vorschläge mit gezielter Auswahl und Schutz, synchronisierter Einkaufsstatus (Schema 9), vereinheitlichter Rezepteinstieg und direkter ChatGPT-Link. Geräte-/Google-/Bring!-Abnahme nach Merge separat.

- v1.1.1 · Wartung nach bestätigtem Praxistest v1.1.0. Herkunft von Vorratsmarkierungen (Schema 10), Einkaufsstatus, Erhalt von Aufwärmnotizen, kombinierte Wochenvorschläge, Tageswechsel, Konflikt- und Kapazitätsschutz, lokale Sicherungserinnerung. [Änderungen und Geräteabnahme](V111-WARTUNG.md). Beschleunigung und Archivierung bleiben gesonderte spätere Aufgaben.

- v1.1.2 · Fehlerkorrektur Wochenvorschläge: Sofortberechnung bei Tages- und Filterwahl; verständliche Hinweise zu verknüpften Tagen und nicht vollständig befüllbaren Vorschlägen. Schutz, Schema 10 und private Google-Datei unverändert. [Details und Geräteabnahme](V112-WOCHENVORSCHLAEGE.md).

- v1.1.3 · Erfolgreichen Bring!-Import abschließen: Übergebene unveränderte Zusatzartikel werden synchronisiert entfernt, Abbruch und automatische Dateibereinigung erhalten sie. [Details und Geräteabnahme](V113-BRING-ZUSATZARTIKEL.md).

- A11.1 · Performance-Basislinie (31.12.2026): synthetische Belastungsdaten bis zu zehn Jahren, reproduzierbare Node-/Chromium-Messungen und CI-Regressionstest. [Analyse und nächste Schritte](A111-PERFORMANCE.md). Nur Tests/Dokumentation; produktive Version 1.1.3 und Datenmodell 10 unverändert. A11.2 (Checkpoint/inkrementeller Abgleich) erst nach Freigabe.

- A11.2 · v1.1.4 (31.12.2026): inkrementelle Berechnung aus lokal bestätigtem Datenstand, optionaler gemeinsamer Checkpoint in einem ausdrücklich bestätigten Blatt der bestehenden Datei. Ursprüngliches Protokoll vollständig erhalten; weiter vollständige Übertragung/Prüfsummenprüfung der Zeilen zum Schutz vor externen Änderungen. Kein neues Rezept-/Plan-Schema, kein Dienstwechsel. [Messwerte, Sicherheitsmodell und Abnahme](A112-CHECKPOINT.md). A11.3 erst nach Praxisfreigabe.

- A11.2 Korrektur · v1.1.5: Live-Fehler HTTP 400 aufgrund einer bereits belegten Tabellenblatt-ID; dynamisch freie ID aus Metadaten, geprüfter einmaliger Kollisionsretry, präzisere Fehlermeldung. [Abnahme](A112-CHECKPOINT.md). A11.3 erst nach bestätigter Geräteabnahme.

- A11.3 · v1.1.6 (31.12.2026): bestätigte rollierende Altdatenbereinigung mit Vorschau, Sicherungsbestätigung, 12 Monaten Kochverlauf, 3 Monaten Planung und 4 Wochen abgeschlossenen Einkaufsdaten; Schutz offener Einkaufswochen, Zusatzartikel und verknüpfter Tage, revisionsbasierte Konflikt- und Empfangslogik. Keine physische Löschung alter Protokollzeilen, Schema 10 unverändert. [Regeln, Messung und Geräteabnahme](A113-AUFBEWAHRUNG.md). A11.4 erst nach Freigabe.

- A11.4 · v1.1.7 (31.12.2026): aktive Ansicht statt Vollaufbau, Suchindex, progressive Rezeptkarten (60 pro Schritt), leichte Sync-Statusdaten und Wiederverwendung validierter Projektion. Schema und lokale Speicherung unverändert; IndexedDB vorerst nicht erforderlich. [Details und Geräteabnahme](A114-ANSICHTEN.md). A11.5 erst nach Praxisfreigabe.

- A11.5 · Abschlussprüfung (31.12.2026): direkter Vergleich A11.1/v1.1.3 gegen v1.1.7 mit identischen Fixtures in derselben CI; zusätzliche native Chromium-Speicherprobe, kombinierte Zwei-Geräte-/Wiederherstellungsregression und dokumentierte Altclient-Grenze. [Abschlussbericht und Betriebsplan](A115-ABSCHLUSS.md). Keine Produktionsänderung; v1.1.7 und Schema 10 bleiben. Weitere Migrationen nur bei nachgewiesenem Bedarf und gesonderter Freigabe.

- v1.1.8 · Durchsuchbare Gerichtsauswahl (31.12.2026): vereinheitlichte sichtbare Suche für Kochen, Aufwärmen und Kochbestätigung; Namensanfänge, Namensbestandteile, Zutaten/Stichwörter, Umlautvarianten, acht Treffer pro Schritt, bewusste Auswahl der bisherigen Rezept-ID. Kein Datenmodell- oder Dienstwechsel. [Details und Geräteabnahme](V118-GERICHTSAUSWAHL.md).

- v1.1.9 · Online-Rezepte (31.12.2026): statische Doppelansicht entfernt, gespeicherte Rezepte unverändert; offene Online-Verweise dynamisch nach ID/Quell-URL gefiltert, Sammelaufbereitung mit bis zu fünf Links und direkter Einstieg in die Paketvorschau. [Details und Geräteabnahme](V119-ONLINE-REZEPTE.md). Schema 10 und Dienste unverändert.

- v1.2.0 · Automatische Kochstatistik (31.12.2026): zurückliegende Kochtage ab Einführungsdatum, Vorrang manueller Bestätigungen/Korrekturen, stabile Rezept-ID, gemeinsame revisionsgesicherte Archivierung und Sortierung nach Häufigkeit bzw. letzter Zubereitung. Schema 11, bestehende Daten-/Google-Datei; keine neuen Dienste. [Regeln und Geräteabnahme](V120-KOCHSTATISTIK.md). Beide Geräte vor dem nächsten Abgleich aktualisieren; Nutzerabnahme nach Merge und Pages.
