# v0.9.3 – Korrekturen zur Geräteabnahme

- Größere Wochentagskürzel. Bei verknüpftem Gericht ist die gesamte farbige Datumsfläche ein separater Button, inklusive Emoji und Datumszahlen. Die restliche Karte öffnet weiterhin die Tagesplanung; bei Tagen ohne Gericht öffnet auch die Datumsfläche die Planung. Kein verschachteltes Steuerelement, kein Klick auf eine wenige Pixel große Teilfläche nötig.
- ChatGPT-Auftrag fordert einen vollständigen JSON-Codeblock mit Kopier-Schaltfläche. Import akzeptiert reines JSON, vollständige Codeblöcke und das beobachtete Kopierformat (HTML-Leerzeichen am Zeilenanfang, Backslashes an Strukturzeilenenden, maskierter HTTP(S)-Doppelpunkt in sourceUrl). Gültiges JSON wird nicht umgeschrieben. Unbekannte oder unvollständige Formate werden weiterhin abgelehnt; unveränderte Schema-/Inhaltsprüfung und bewusste Übernahme. GPT-Import öffnet direkt die Zwischenablage-Vorschau, ohne auf den Google-Rezepteingang zu warten.
- Bring!-Übergabe: kein Beispieltest und keine lokale Testfreigabe mehr erforderlich; neue Geräte legen nach Bestätigung ausschließlich die echten ausgewählten Artikel an. Kein neuer Dienst. Alte offene (auch Test-)Übergabedateien bleiben bis zur verifizierten Bereinigung gesperrt. Private Tabelle wird nie veröffentlicht; separate temporäre Datei, bestätigte Linkfreigabe, Löschung sowie Wiederanlauf-/Fehler-/Kontoprüfung unverändert. Offizielle Bring!-Importvorschau vor Hinzufügen weiterhin prüfen. Die reale Übernahme auf dem eigenen Gerät ist nicht Teil der simulierten CI.
- Keine Datenmodelländerung (Schema 8), keine Migration erforderlich. App-/SW-Version 0.9.3. Beide Geräte nach Merge und Pages aktualisieren; JSON-Sicherung empfohlen.

## Abnahme

1. Bei Kochen/Aufwärmen mit hinterlegtem Rezept auf Wochentag, Zahl und Emoji tippen: Gerichte-Editor. Auf Gerichtsnamen tippen: Tagesplanung. Bei Baguette/Auswärts bleibt Tagesplanung erreichbar.
2. Ursprüngliches fehlerhaft kopiertes Paket erneut einfügen, Vorschau öffnen, Zutaten/Quelle/Portionen/Prüfhinweise kontrollieren, ausdrücklich übernehmen. Neuen ChatGPT-Auftrag und Kopier-Schaltfläche am JSON-Codeblock ausprobieren.
3. An Bring! übergeben → Einkaufsliste für Bring! bereitstellen → Freigabe bestätigen → Bring!-Rezeptimport öffnen → in Bring! prüfen/hinzufügen → zurück und temporäre Datei löschen. Bei alter offener Datei zuerst bereinigen. Keine fiktiven Artikel mehr.

A10 bleibt bis zur Nutzerfreigabe zurückgestellt.
