# v1.1.0 – Komfort nach A10

> Versionshistorie. Die aktuellen Ergänzungen zu Einkauf, Planung, Abgleich und Sicherungen stehen in [v1.1.1](V111-WARTUNG.md).

* Vorschläge: immer heute bis heute + 6, maximal zwei markierte Tage; alte Planung ist sichtbar, nur bewusst bestätigter Ersatz. Gekochte und eingekaufte Tage geschützt. Bei Kochtag mit verbundenem Aufwärmtag müssen beide Tage ausgewählt sein; ein Aufwärmtag darf getrennt ersetzt werden.
* Einkaufsstatus: rotes, orangegelbes, blaues und grünes Badge rechts, drei Bring!-Bezeichnungen zweizeilig. Verknüpfte Restetage erben den Status des Kochtags. Orange bedeutet Übergabe initiiert, keine Rückmeldung von Bring!. Bei leerer Liste ist ausdrücklich eine reine Statusmarkierung möglich. Grün wird durch Übergabe nicht überschrieben.
* Datenmodell 9: optionales Feld purchaseStatus; vorhandene Planungsereignisse und Sicherungen bleiben kompatibel, keine neue Google-Datei. Beide Geräte aktualisieren.
* Neues Gericht bündelt Link, JSON und manuelle Erfassung. Google-Rezepteingang bleibt als weitere Möglichkeit. Online-Ideen öffnen ChatGPT direkt; Clipboard wird beim Klick versucht. ChatGPT URL-Vorbelegung ist nicht garantiert; bei Bedarf manuell aus Zwischenablage einfügen. JSON wie bisher prüfen und bewusst speichern.

## Geräteabnahme
Vor Merge auf beiden Geräten abgleichen und JSON exportieren. Nach grünem CI und eigenem Merge auf beiden Geräten aktualisieren. Auf Pixel 9/10 und Windows: alle Statusvarianten, Umschalten, Vorschläge über Jahreswechsel, direkte Inspiration, Zwischenablage und JSON-Vorschau, reale Bring!-Übergabe/Bereinigung, gegenseitiger Abgleich kontrollieren.
