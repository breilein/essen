# v0.9.4 – Reservierung und verständlicher JSON-Import

- Auswärts essen: am Wochentag und im Planungsdialog ein Dropdown unter Reservierung, drei auswählbare Werte (reserviert, noch nicht reserviert, keine Reservierung erforderlich). Bei noch keinem Status erscheint ein nicht auswählbarer Platzhalter; Altbestände bleiben offen. Baguette-Auswahl unverändert. Vorhandene Statusdaten und gemeinsame Sync-Slots bleiben erhalten.
- JSON-Vorschau: neuer einzelner Vorschlag ist vorausgewählt, auch wenn Prüfhinweise vorhanden sind. Bei einem direkt eingefügten Paket mit mehreren Rezepten werden vollständige, eindeutige Vorschläge mit und ohne Prüfhinweise vorausgewählt; Google-Posteingang-Stapel bleiben vorsichtig vorausgewählt. Keine automatische Übernahme. Dubletten, belegte IDs, fehlende Basisportionen, fehlerhafte Felder oder ein geänderter Datenstand werden weiterhin geprüft. Der sichtbare Fußbereich erklärt Auswahl, Sperrgründe, Prüfhinweise und Fehler bei der Übernahme. Zutaten-/Rezepteditor zunächst eingeklappt; Prüfhinweise bleiben sichtbar.
- Der Klick Mit ChatGPT aufbereiten ist bereits die bewusste Benutzeraktion. Der vorbereitete Auftrag wird dabei direkt in die Zwischenablage geschrieben, sofern die Browserberechtigung es zulässt. Rückmeldung erst nach erfolgreichem Schreiben; Erneut kopieren oder manuelle Markierung bei Fehler. Kein automatischer Versand an ChatGPT.
- Datenmodell 8 unverändert. App- und SW-Version 0.9.4. Keine Änderungen an Bring!, Google-API oder A10.

## Abnahme

1. Auswärts essen im Plan und direkt auf der Karte: alle drei Reservierungswerte prüfen; Baguette weiterhin als Auswahl. Zweites Gerät abgleichen.
2. JSON-Paket mit 4 Basisportionen, unbekannter Aktivzeit, Zutaten mit Dezimal- und Nullmengen sowie Prüfhinweisen in die Vorschau laden. Automatisch vorausgewählt; Übernehmen aktiv. Prüfhinweise lesen, bewusst speichern. Rezeptdaten kontrollieren. Duplikate oder fehlende Basisportionen müssen weiterhin bestätigt/ergänzt werden.
3. Mit ChatGPT aufbereiten: ohne zweiten Klick sollte der Auftrag kopiert sein; bei Browserablehnung erneut oder manuell kopieren. ChatGPT öffnen, einfügen, absenden. Fertiges JSON importieren. Beide Geräte nach Merge und Pages aktualisieren, Sicherung empfohlen.

A10 erst nach praktischer Freigabe.
