# Unser Wochenmenü v1.1.1

## Sicher aktualisieren

Vor dem Merge beide Geräte abgleichen und eine JSON-Sicherung außerhalb des Repositorys ablegen. Nach der Pages-Veröffentlichung alle Geräte auf v1.1.1 aktualisieren, bevor ihr neue Einträge synchronisiert. Die App behält die private Tabelle, die Berechtigungen und den bisherigen lokalen Speicherschlüssel. Versionen 1 bis 9 bleiben importierbar. Der neue Stand wird erst nach erfolgreichem Speichern geschrieben.

## Einkauf und Wochenplan

- Schema 10 ergänzt die Vorratsmarkierung um Datum und Gerichts-ID je Quelle. Unveränderte ältere Markierungen bleiben im Protokoll lesbar. Ohne eindeutige Herkunft erscheint die Zutat einmalig zur erneuten Prüfung. Die Vorratsentscheidung bei Bedarf neu setzen.
- Standardmäßig sind offene Tage und rote Kochtage beziehungsweise ausdrücklich zu kaufendes Baguette vorausgewählt. Orange, blau und grün bleiben bei kochbaren Gerichten manuell wählbar. „Alle auswählen“ schließt sie bewusst ein. Erneute Auswahl bereits markierter Gerichte gilt nur für die Sitzung. Die sonstige manuelle Tagesauswahl bleibt lokal. Nach Übergabe an Bring! die Artikel prüfen und die temporäre Datei löschen. Orange kennzeichnet den gestarteten Import. Grün bleibt manuell.
- Bei Änderungen von Zutaten oder Basisportionen gibt es für aktuelle und künftige gelbe und grüne Kochtage eine Frage zum Zurücksetzen des Status. Ein bloßer Text- oder Bewertungswechsel genügt dafür nicht.
- Bearbeiten eines Kochtags erhält Notiz und Freitext des weiter verknüpften Aufwärmtags. Die heutige Ansicht folgt dem Kalender automatisch. Manuell angewählte Wochen bleiben bis zur Rückkehr über Heute oder einem Neustart stehen.
- Wochenvorschläge prüfen Kombinationen für beide ausgewählten Tage. Eine komplette Belegung hat Vorrang. Alte freie-Woche-Berechnung entfernt, Tests auf den aktiven Weg umgestellt.

## Abgleich und Sicherung

Bei einer Konfliktlösung werden unveränderte Prüfeinträge für den Kochtag nicht zurückgeschrieben. Ein Vorschlag prüft die Revision für Kochbestätigungen mit. Bereits eingekaufte oder inzwischen als gekocht bestätigte Tage sind bei der Übernahme eines solchen Konfliktvorschlags gesperrt. Beide Geräte müssen denselben aktuellen Code nutzen.

Eine lokale Erinnerung erscheint bei Änderungen nach 30 Tagen ab erster Änderung bzw. letzter regulärer Exportanforderung. Sie enthält keine Rezeptdaten. Prüft den Download selbst, da der Browser die erfolgreiche Ablage nicht bestätigt. Rohdatenexport setzt die Erinnerung nicht zurück.

Die App verarbeitet das vollständige gemeinsame Protokoll. Ab 80 Prozent warnt die Anzeige. Eine Schreibreserve von 20 Ereignissen unterhalb der Lesegrenze 12.000 schützt im Zwei-Geräte-Betrieb vor einer weiteren gleichzeitigen Charge. Die gesamte bekannte Warteschlange muss vor jeder Übertragung noch passen. Bei Überschreitung bleiben Vormerkungen lokal erhalten. Das ist keine serverseitige Sperre für beliebig viele parallele Clients.

Bei Warnung auf beiden Geräten sichern, Status der Warteschlangen und Konflikte prüfen und eine gemeinsame Wartung planen. Keine Zeilen manuell löschen oder umsortieren. Eine spätere Archivierung braucht einen überprüften vollständigen Ausgangsstand, eine unveränderte Archivkopie, eine koordinierte Umschaltung beider Geräte und einen getesteten Rückweg. Archivierung und beschleunigtes Einlesen sind nicht Teil dieses Updates.

## Abnahme

1. Zwei verschiedene Tage mit gleicher Zutat und gleicher Menge getrennt auswählen und den Vorrat prüfen.
2. Verknüpfte Notiz speichern, Kochtag bearbeiten, auf dem zweiten Gerät kontrollieren.
3. Gelb, Blau und Grün prüfen, gezielt erneut auswählen, geänderte Basisportionen mit beiden Antworten testen.
4. Über Sonntag/Montag und 13 Uhr prüfen, eine manuell gewählte Woche beibehalten.
5. Konflikte und Protokollgrenzen nur mit künstlichen Testdaten nachstellen. Reale Bring!-Übergabe, Abgleich und Download auf beiden Geräten nach Veröffentlichung prüfen.
