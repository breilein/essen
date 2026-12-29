# A08 – Rezeptinspiration

App v0.8.0 · Datenmodell 6 unverändert · A07 vom Nutzer praktisch bestätigt.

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
