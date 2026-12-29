# A08 – Rezeptinspiration

App v0.8.2 · Datenmodell 6 unverändert · A07 und A08 v0.8.0 vom Nutzer praktisch bestätigt.

## Erweiterung v0.8.1

**30 zusätzliche, eigenständig formulierte GPT-Rezeptvorschläge** für vier Portionen, mit strukturierten Zutaten, Mengen und kurzen Zubereitungsschritten. Die Zeitangaben von ca. 15–30 Minuten sind Schätzungen, keine gemessenen Kochzeiten; die Vorschläge sind nicht praktisch in der Küche getestet. Alle Mengen und Notizen bleiben vor der Übernahme editierbar. Der Filter „Nur Rezepte mit Zutaten (30)“ zeigt ausschließlich diese Vorschläge. Sie sind vollständig offline verfügbar und nach Speichern sofort in der Einkaufsliste verwendbar. Die 50 vorhandenen Quellenverweise und ihre stabilen IDs bleiben unverändert.

| Gruppe | Verweise | Vollständige Vorschläge | Gesamt |
|---|---:|---:|---:|
| Fleisch & Geflügel | 8 | 6 | 14 |
| Fisch & Meeresfrüchte | 7 | 4 | 11 |
| Nudeln & Gnocchi | 7 | 6 | 13 |
| Kartoffeln & Reis | 8 | 5 | 13 |
| Vegetarisch & vegan | 7 | 5 | 12 |
| Suppen & Eintöpfe | 5 | 4 | 9 |
| Cookit | 8 | 0 | 8 |
| Gesamt | 50 | 30 | 80 |

**Bedienung:** Bei vollständigen Vorschlägen „Rezept übernehmen“ und nach Prüfung speichern. Bei Webseiten-Rezepten ist „Link für Import“ die bevorzugte Aktion, „Nur merken (ohne Zutaten)“ dient ausschließlich als Link-Lesezeichen. Bestehende Merker werden durch einen späteren Vollimport nicht automatisch überschrieben oder ergänzt. Bereits vorhandene Zutaten/Notizen bleiben unangetastet.

Bei der Abnahme v0.8.1 auf beiden Geräten: Filter mit 30 vollständigen Vorschlägen prüfen, ein Gericht übernehmen, Zutaten kontrollieren, in zukünftigen Kochtag einplanen, Einkaufsliste und gemeinsamen Abgleich prüfen.

---

Nachfolgend ursprüngliche Dokumentation v0.8.0.

## Auswahl

50 öffentlich zugängliche Rezeptverweise, recherchiert am 29.12.2026. Nur selbst formulierte bzw. beschreibende Gerichtsnamen, Quellen, URLs und Kategorien sind enthalten. Die Originalseiten wurden bei der Recherche geöffnet; künftige Erreichbarkeit, Werbung, Cookie-Abfragen und Änderungen durch Anbieter liegen außerhalb der App. Die Cookit-Auswahl enthält öffentlich zugängliche Drittanbieter-Rezepte für den Bosch Cookit, keine Integration in dessen Geräte- oder Kontosystem.

| Gruppe | Anzahl |
|---|---:|
| Fleisch & Geflügel | 8 |
| Fisch & Meeresfrüchte | 7 |
| Nudeln & Gnocchi | 7 |
| Kartoffeln & Reis | 8 |
| Vegetarisch & vegan | 7 |
| Suppen & Eintöpfe | 5 |
| Cookit | 8 |

Quellen: Emmi kocht einfach, Gaumenfreundin, Einfach Kochen, Chefkoch, Cookit-Kitchen, Cookit erleben. Die gepflegte Liste steht in `js/inspiration-core.js`. Die IDs sind dauerhaft an die jeweiligen Einträge gebunden und sollen bei späteren Änderungen nicht neu vergeben werden.

## Bedienung

1. **Gerichte → Inspiration**. Nach Namen, Gruppe oder Quelle suchen/filtern. Der Schalter zeigt auf Wunsch nur bisher nicht gespeicherte Ideen.
2. **Originalrezept** öffnet die Quellseite (Internet erforderlich). **Link kopieren** zeigt den Link und ermöglicht das Kopieren zur Aufbereitung im Chat. Fertige Vorschläge wie bisher über **Rezepte importieren** prüfen und bestätigen. Wer direkt einen vollständigen Vorschlag importieren möchte, sollte vorher keinen separaten Verweis speichern; der bestehende Rezeptimport warnt vor Duplikaten.
3. **Als Verweis merken** öffnet den editierbaren Gerichtedialog. Titel, Quelle, Kategorie und URL sind vorbelegt, Cookit hat ein entsprechendes Stichwort. Keine Mengen, Zeiten oder Zubereitung werden erfunden; die vier Basisportionen sind die App-Vorgabe, nicht die Portionsangabe der Originalquelle. Zutaten können ergänzt werden. Abbrechen verändert nichts.
4. Erst **Speichern** übernimmt den Verweis in die Sammlung. Bereits anhand stabiler ID oder übereinstimmender Quellen-URL erkannte Verweise können geöffnet statt nochmals übernommen werden. Gleichnamige Gerichte ohne passenden Link werden vor einer neuen Speicherung erfragt. Gleichzeitige Anlage derselben Idee verwendet dieselbe ID und die vorhandene Sync-Konfliktprüfung. Keine automatischen Überschreibungen.
5. Eigene Kochbuch-, Cookit- und Webrezepte oder Kreationen weiterhin mit **+ Gericht** und den Feldern Quelle, Seite, Link, eigene Zubereitung erfassen; alternativ über den vorhandenen Import.

## Datenschutz und Technik

Der öffentliche Katalog wird zusammen mit der PWA lokal gecacht. Keine automatische Abfrage externer Rezeptseiten, keine Tracker oder neuen Dienste, keine Rezeptfotos oder vollständigen fremden Rezepttexte im Repo. Der Katalog wird nicht als Ganzes in die Google-Tabelle geschrieben. Bestätigte Verweise sind normale Rezeptdatensätze; bestehende Offline-Warteschlange und Sync-/Konfliktlogik bleiben erhalten. Keine neue Google-Tabelle, keine zusätzlichen Freigaben, keine neue Schemaversion. JSON-Sicherung bleibt erhalten.

## Abnahme auf beiden Geräten

- Vor dem Update optional aktuelle JSON-Sicherung exportieren; dann Version 0.8.0 installieren.
- Gerichte → Inspiration: alle 50 sehen, Cookit und Quelle filtern, Suche ausprobieren, einen Link öffnen/kopieren.
- Speicherdialog prüfen, einmal abbrechen, anschließend einen gewünschten Verweis speichern und Zutaten nach Bedarf ergänzen. Gemeinsamen Abgleich durchführen; auf dem zweiten Gerät muss derselbe Verweis als gespeichert erscheinen.
- Offline Inspiration öffnen, suchen und ggf. einen Verweis lokal speichern; nach Wiederverbindung abgleichen.
- Bestehenden Wochenplan, Einkaufsliste und Bring!-Übergabe weiterhin wie gewohnt nutzen.
- Auswahl und Bedienung rückmelden. A09 erst nach Freigabe.


## Komfort v0.8.2

- **Einkauf:** oben und unten dieselben Aktionen Zusatzartikel/Bring!. Die eingebauten 121 Lebensmittel/Getränke sind alphabetisch sortiert und durchsuchbar (auch Schreibvarianten wie Camenbert); freie Eingaben bleiben möglich. Hygieneartikel bleiben bewusst außerhalb des Katalogs.
- **Sortierung:** standardmäßig Warengruppen, alternativ alphabetisch oder manuell. Icons folgen dem tatsächlichen Einkaufsnamen einschließlich Ersetzungen. Unbekannte Namen erhalten ein neutrales Korbsymbol. Manuelle Reihenfolge am Griff mit Maus oder kurzem Halten auf Touch (ca. 320 ms); antippen öffnet Auf/Ab, Pfeiltasten funktionieren ebenfalls. Vorräte bleiben getrennt. Reihenfolge ist lokal pro Gerät/Woche (bis 20 Wochen), nicht synchronisiert; Bring! kann selbst anders sortieren.
- **Persönliche Namen:** Mit verbundener privater Tabelle unter Daten & App → Persönliche Namen beide Vornamen eingeben, Speichern bestätigen. Auf dem zweiten Gerät Abgleich oder „Namen abrufen“. Namen lokal für Offline-Nutzung zwischengespeichert, nicht in der App, im GitHub-Repo, JSON-Export oder Bring!-Datei. Vorhandenes privates Profilblatt App_Profil, A1:A2 (Foto) unberührt; Namensmarker in A3:C3. Unbekannte Belegung nicht überschreiben. Bei zeitgleicher Profilbearbeitung gibt es keine atomare Sheets-Vergleich-und-Schreib-Operation; daher Namen nur auf einem Gerät einrichten/ändern.
- **Zutatenstatus:** „Zutaten vorhanden“ heißt mindestens eine Zutat, nicht zwingend vollständige Mengen. „Zutaten fehlen“ bei einem leeren Rezept. Inspiration: Alle (80), Mit Zutaten (30), Webseiten (50). Webseiten können ohne Mengen gemerkt und geplant werden, zählen jedoch erst mit Zutaten zur Einkaufsberechnung. Vollrezepte lassen sich direkt übernehmen.
- **Verweis vervollständigen:** später einen passenden Import (gleicher kanonischer Webseiten-Link) öffnen. Bei einem leeren vorgemerkten Inspirationsverweis im Vorschlag gezielt „Vorhandenen Verweis ergänzen“ auswählen, Rezept/Basisportionen prüfen, Vorschlag auswählen und bestätigen. Persönlicher Name, Kategorie, Favorit, Bewertungen, eigene Notizen, bekannte Zeiten und geplante Tage bleiben erhalten. Die interne ID wird für die kanonische Importquittung in einer validierten Transaktion ersetzt und alle geplanten Verknüpfungen werden aktualisiert. Nicht automatisch bei gefüllten Rezepten oder unpassenden Links.

**Geräteabnahme:** Vor dem Versionswechsel JSON-Sicherung erstellen, Service-Worker-Update auf beiden Geräten annehmen. Auf 320 px und Android beide Buttons, Zusatzartikelsuche, Mengen, Icons, Warengruppen, Maus-/Touch-Reihenfolge (auch Neuladen), Vorräte und Bring!-Übergabe prüfen. Kontrollieren, dass Namen im bestehenden privaten Sheet gespeichert und auf dem zweiten Handy auch offline angezeigt werden. Alle Inspirationsfilter testen, Linkmerker mit geplanter Verwendung und Favorit per Import einmal ausdrücklich ergänzen, anschließend prüfen, dass kein Duplikat entsteht und beide Geräte den gleichen Stand haben.
