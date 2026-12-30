# A09 Komfort · v0.9.1

## Bedienung

- Wochenplan: Tageskarten öffnen weiterhin die Planung. Darunter Zutaten mit skalierten Mengen und Zubereitung separat aufklappen (nur lesen); Aufwärmtag zeigt die Portionen des verbundenen Kochtags, sonst ausdrücklich Basisportionen. Bei Linkmerkern kann der Originalverweis geöffnet werden; fehlende Zutaten/Zubereitung sind markiert.
- „Gericht bearbeiten“ öffnet den Datensatz direkt unabhängig von Suchfiltern. Beim Schließen Rückkehr zum ursprünglichen Wochentag. Gerichte: Zutaten strukturiert bearbeiten, Rezept in Leseansicht mit Absätzen/gegebenenfalls bereits nummerierten Schritten, eigene Texte mit automatisch wachsendem Feld bearbeiten. Speichern bleibt zentral; beim Schließen geänderter Eingaben wird nachgefragt. Wünsche/Bewertungen und weitere Angaben lassen sich zusammenklappen.
- Mahlzeitentypen: Kochen schwarz, Aufwärmen dunkelorange, Auswärts grün, Baguette braun, keine Zubereitung grau. Emojis in Auswahl und Tageskarte, Kategorie-Emojis in Sammlung und Editor; native Optionsfarben können auf Android je nach Systemdarstellung abweichen. Gespeicherte Typen/Kategorien unverändert.
- Einkauf: alle geeigneten Tage ab heute standardmäßig ausgewählt. Eigene Auswahl lokal je Gerät und Kalenderwoche, bis zu 20 Wochen; nicht in der gemeinsamen Tabelle oder JSON-Sicherung. Ausgewählte offene Tage und Kochtage ohne Zutaten erzeugen Warnungen. Vergangene, Aufwärm-, Auswärts-, Baguette- und freie Tage nicht auswählbar. Zusatzartikel bis Wochenabschluss unabhängig von der Auswahl.
- Daten & App: „Jetzt abgleichen“ erklärt den Versand eigener gespeicherter Änderungen und Abruf fremder Änderungen, automatische Aktualisierung bei geöffneter verbundener App, Konfliktprüfung. „Auf Aktualisierung prüfen“ zeigt Status, Fehler und Aktivierungsbutton direkt im Installationsfeld; außerhalb der Einstellungen weiterhin globaler Update-Hinweis. Kein manuelles Hochscrollen.

## Mengen und Übertragung

- Bestehende berechnete Schlüssel pro Name/Einheit, Rezeptdaten, gespeicherte Vorräte, manuelle Wochenanpassungen und Sync-Schema 7 bleiben erhalten. Mengen-/Signaturprüfung bezieht sich auf die aktuelle Tagesauswahl. Andere Bedarfsmengen lösen weiterhin den Prüfhinweis aus; keine automatische Übernahme einer veralteten Menge.
- Gruppierung ausschließlich nach normalisiertem Namen (Leerraum, Unicode, Groß-/Kleinschreibung) und expliziten eindeutigen Formen: Knoblauchzehe(n), Zwiebel(n), Kartoffel(n), Ei/Eier, Sojasoße/Sojasauce. Keine Gleichsetzung anhand allgemeiner Lebensmittel-Suchbegriffe (z. B. Schlagsahne und Schmand). Die zugrunde liegenden Teilmengen bleiben einzeln einsehbar, mit Quellen sowie Stift und Vorratscheckbox. Gruppencheckbox kann alle Teilmengen gemeinsam in einer validierten Transaktion abwählen/wieder aufnehmen. Gemischte Vorratszustände werden angezeigt. Bei manueller Sortierung wird die ganze Gruppe bewegt.
- Kompatible Einheiten werden addiert (g/kg, ml/l, identische dokumentierte Einheiten); g und ml, EL und TL usw. bleiben ausdrücklich getrennte Teilmengen. Unbekannte Mengen bleiben offen. Zusatzartikel bleiben getrennt editierbar. Kopier- und Bring!-Export gruppieren auch gleichnamige Zusatzartikel mit benötigten Rezeptzutaten, ohne die Ursprungsdaten zu ändern.
- Bring!: pro Lebensmittel genau eine Zeile, ggf. zusammengesetzte Mengenangaben; Bring! interpretiert die Zeichenkette selbst. Gemischte Einheiten am Smartphone in der Importvorschau kontrollieren. Die App hat keinen Rückabgleich, die Drive-Datei bleibt separat, bewusst freizugeben und zu löschen. Keine neue Berechtigung und keine Freigabe der gemeinsamen Tabelle.

## Prüfung und Abnahme

Node-Regressionsprüfungen einschließlich Auswahl, offene/fehlende Tage, Gruppenexport, Einheiten, sichere Namensvarianten, Vorrats- und Override-Signaturen. Chromium: bestehende Mobil-/Desktop-, Offline-, Update-, Zwei-Konten-Simulationen plus Tageskarten, Lese-/Bearbeitungsmodus, ungespeicherte Änderungen, lokale Einkaufsauswahl, Gruppen und Inline-Update.

1. Vor Merge beide Geräte abgleichen und JSON-Notfallsicherung speichern. Nach grünem CI selbst mergen, Pages abwarten, beide Geräte auf v0.9.1 aktualisieren.
2. Wochenplan auf 320/393 px: Zutaten für geplante Portionen, Aufwärmtag, Rezept, Direkteditor und Rückkehr; Mahlzeitenauswahl/Farben und Kategorie-Emojis prüfen. Langes Rezept lesen, editieren und speichern.
3. Einkauf: zwei verschiedene Tage auf den zwei Geräten auswählen, gemeinsame Rezept-/Vorratsdaten abgleichen, Filter bleibt je Gerät. Fehlenden Zutatenhinweis, teilweise und vollständig abgewählte Gruppen, veränderte Teilmengen, manuelle Reihenfolge und Zusatzartikel prüfen.
4. Bring! mit gemischten Einheiten (etwa Schlagsahne in g und ml) und offenen Mengen praktisch erproben, prüfen, ob der Artikel genau einmal mit brauchbaren Mengen erscheint. Danach separate Übergabedatei löschen. Kein Versprechen über Bring!-Parsing ohne Nutzerabnahme.
5. Unter Daten & App Aktualisierungsstatus im selben Feld prüfen und „Jetzt abgleichen“ auf beiden Geräten nutzen. A09-Historie, Wünsche, Offline-Nutzung und Sicherung erneut prüfen. A10 erst nach ausdrücklicher Freigabe.
