# A11.3 · Altdatenbereinigung (v1.1.6)
Stand 31.12.2026. A11.2 einschließlich v1.1.5 vom Nutzer praktisch freigegeben. Schema 10, lokale Speicherkennung, private Google-Datei, Scope, Profil und Rezepteingang unverändert.

## Regeln
| Bestand | Bereinigungsstichtag |
| --- | --- |
| Bestätigte Kochhistorie | Vor dem heutigen Datum minus 12 Kalendermonate |
| Wochenplan | Vor dem heutigen Datum minus 3 Kalendermonate |
| Abgeschlossene Einkaufsdaten | Gesamte Einkaufswoche liegt vor heute minus 28 Tage |
| Rezeptsammlung einschließlich Zutaten und Anleitung, Favoriten, Bewertungen, Wünsche, Importquittungen, Rezeptverknüpfungen, Profil | Unbegrenzt; keine Änderung |
Die Stichtage selbst werden behalten. Bei kürzeren Monaten wird auf den letzten gültigen Tag begrenzt (z. B. 31. Mai → 28./29. Februar). Zeiten werden auf dem Gerät als lokale Kalendertage berechnet.

Eine Einkaufswoche wird nur bereinigt, wenn alle Zusatzartikel bereits entfernt sind und kein Kochtag bzw. einkaufsbedürftiger Baguettetag dieser Woche den Status „nicht bei Bring!“ oder „bereits bei Bring!“ hat. „Eingekauft“ und „ohne Bring!“ gelten für diesen Zweck als abgeschlossen bzw. ausdrücklich außerhalb der Bring!-Liste; das ist keine automatische Einkaufsbestätigung. Wochen ohne solche Planungen und ohne Zusatzartikel können bereinigt werden. Offene alte Einkaufswochen bleiben mitsamt ihren Artikelanpassungen und Vorratsmarkierungen erhalten; zugehörige alte Planungstage und verknüpfte Koch-/Aufwärmtage werden ebenfalls geschützt. Verknüpfte Tage werden immer gemeinsam bereinigt oder beide erhalten. Keine Umdeutung alter Pläne in bestätigte Kochereignisse.

Es gibt keine automatische Löschung beim App-Start. Unter Daten & App → Gemeinsame Daten → Datenpflege & Beschleunigung → Altdaten prüfen wird eine aktuelle Vorschau angezeigt. Beide Geräte müssen aktualisiert und abgeglichen sein, keine lokalen Vormerkungen und keine Konflikte. Sicherung exportieren und Datei prüfen; Bestätigung setzen; erst der ausdrückliche Klick mit zusätzlicher Rückfrage führt zur Bereinigung. Der Stand wird vor dem Vormerken erneut online geprüft. Bei verändertem Stand muss neu geprüft werden. Die App löscht nur die in der Vorschau enthaltenen Einträge.

## Synchronisation und Grenzen
Anwendungsseitige Löschereignisse werden als bestehendes Schema 10 synchronisiert. Die Mengen werden in begrenzte Ereignis-Batches aufgeteilt; verknüpfte Tage sind atomar. Revisionen und Leseschutz der relevanten Planungstage verhindern die Übernahme veralteter Löschvorschläge nach zwischenzeitlichen Änderungen. Unabhängige neue Einträge (insbesondere neu hinzugefügte Zusatzartikel) werden nicht gelöscht; ein Konflikt mit einer neueren Änderung bleibt sichtbar. Eine veraltete Bereinigung darf nicht pauschal als Konfliktvorschlag erzwungen werden; den gemeinsamen Stand behalten und eine neue Vorschau erstellen. Ein auf einem Offline-Gerät entstandener Konflikt wird weiterhin bewusst geklärt. Bei Antwortverlust bleiben die bestehenden Ereignis-IDs vorgemerkt und werden nicht erneut angewendet. Große Bestände können vor der Bestätigung vorübergehend zusätzlichen lokalen Speicher für die Warteschlange benötigen. Bei Speicher- oder Kapazitätsfehlern bleiben vorherige bestätigte Daten erhalten; vorher sichern.

Die Kochstatistik und ihre Wirkung auf Wochenvorschläge beziehen sich künftig auf den tatsächlich gespeicherten Verlauf, nach Bereinigung in der Regel die vergangenen zwölf Monate. Keine lebenslange Zählung mehr versprochen. Die Originalzeilen sowie Revisions-/Deduplikationsinformationen des Protokolls bleiben erhalten: Diese fachliche Bereinigung reduziert den aktiven Bestand und Checkpoint-Größe, **nicht** das physische alte Google-Protokoll oder dessen Übertragungsmenge. Physische Rotation/Archivierung ist getrennt freizugeben. Nach bestätigter Bereinigung kann mit der bisherigen Funktion der Checkpoint erneuert werden. Keine automatische Entfernung früherer JSON-Sicherungen.

## Synthetische Messung
`node benchmarks/retention.cjs` mit der A11.1-Fixture (500 Rezepte, 3650 Tage, 10.961 ursprüngliche Ereignisse). 1.642 Kochhistorieneinträge und 2.540 Planungstage werden bereinigt. Alle 130 alten Einkaufswochen haben in dieser Fixture offene Zusatzartikel und bleiben geschützt; dadurch werden zusätzlich 1.019 ältere Planungstage erhalten. 18 neue begrenzte Protokollereignisse. Aktiver Datenbestand 1,61 → 1,09 MB (UTF-8-JSON); lokal gespeicherter Gesamtbestand inklusive Synchronisationsmetadaten 3,55 → 2,56 MB (rund 28 % weniger). Die Originalereignisse bleiben vollständig erhalten. Die Zahlen sind keine Aussage zur tatsächlichen privaten Tabelle; der Effekt hängt davon ab, wie viele ältere Einträge vorhanden und abgeschlossen sind.

## Abnahme
1. PR mergen, Pages abwarten, beide Geräte auf v1.1.6 aktualisieren. JSON-Sicherung beider Geräte herunterladen und prüfen.
2. Beide Geräte manuell abgleichen; auf einem Gerät Daten & App → Datenpflege & Beschleunigung → Altdaten prüfen. Bei jungem Bestand ist „Keine zu bereinigenden Einträge vorhanden“ korrekt.
3. Bei vorhandenen Kandidaten Vorschau prüfen, Sicherung bestätigen, Bereinigung ausdrücklich starten; auf Bestätigung warten. Zweites Gerät abgleichen; erhaltene Rezepte, Favoriten, aktuelle Pläne und offene Einkaufsartikel prüfen. Bei Konflikten den gemeinsamen Stand behalten und Vorschau erneut prüfen.
4. Bei Bedarf anschließend das Protokoll zusammenfassen. Kein Zugriff auf produktive Nutzungsdaten bei der Entwicklung. Tests mit synthetischen Daten und simulierter Google-API; Live-Pages und tatsächliche Geräte erst nach Merge praktisch abnehmen.
