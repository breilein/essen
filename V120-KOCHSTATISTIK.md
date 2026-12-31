# v1.2.0 – Automatische Kochstatistik

## Fachliche Regeln
- Ein unveränderter Kochtag ab 31.12.2026 zählt nach Ablauf seines lokalen Kalendertages einmal. Heutige und zukünftige Planung, Aufwärmen, Auswärtsessen, Baguette und freie Tage zählen nicht automatisch.
- Bestehende manuelle Kochbestätigungen bleiben erhalten, auch vor dem Einführungsdatum. Ältere unbestätigte Planung wird nicht rückwirkend als gekocht interpretiert. Bei späterer Installation gilt ebenfalls das feste Einführungsdatum.
- Pro Datum zählt höchstens eine Mahlzeit. Eine ausdrückliche Korrektur/Bestätigung hat Vorrang. „Nicht zählen“ schließt das Datum auch dann aus, wenn eine Planung bestehen bleibt. Löschen/Ändern eines noch nicht archivierten reinen Plan-Kochtages korrigiert die daraus abgeleitete Statistik.
- Zähler und letztes Kochdatum gehören zur stabilen Rezept-ID, nicht zum Namen, den Zutaten oder Bewertungen. Rezeptbearbeitung setzt nichts zurück. Beide Geräte leiten dieselbe Statistik aus den gemeinsamen Daten ab; es gibt keinen pro Gerät inkrementierten Zähler.
- Gerichtskarten zeigen die Häufigkeit einschließlich null und das letzte Kochdatum; Sortierung nach Häufigkeit bzw. längster Kochpause (noch nie gekocht zuerst). Wochenvorschläge berücksichtigen auch die gespeicherte letzte Zubereitung.

## Aufbewahrung und Migration
Schema 11 erweitert die bestehenden Daten um explizite Ausschlüsse, kompakte Summen pro Rezept und eine Archivgrenze. Alte Sicherungen werden validiert und migriert. Beim Aufräumen der Planung (3 Monate) werden relevante automatisch gezählte Tage als Historie erhalten; nach 12 Monaten werden die Einzelereignisse pro Rezept in Anzahl und jüngstes Datum zusammengefasst. Die Archivgrenze verhindert Doppelzählung, selbst wenn eine alte Planung wegen offener Einkaufsdaten erhalten bleibt. Archivierte Einzeltermine sind nicht mehr korrigierbar. Bereits vor diesem Update gelöschte Historie kann nicht rekonstruiert werden. Das gemeinsame append-only Protokoll und seine ursprünglichen Zeilen bleiben erhalten. Konflikte werden nicht durch Addition unterschiedlicher Archivstände gelöst. Ein vollständiger Wiederaufbau aus dem Protokoll ist weiterhin möglich.

## Manuelle Abnahme
1. Auf beiden Geräten abgleichen, JSON-Sicherung erstellen, beide Apps aktualisieren, dann erneut abgleichen. Keine alte App parallel mit Schema 11 verwenden.
2. Einen Kochtag ab Einführungsdatum im Plan belassen; nach Mitternacht einmalige Erhöhung und Datum in der Gerichtskarte prüfen, auch nach erneutem Start und auf zweitem Gerät.
3. Gericht umbenennen und Zutaten ändern: Anzahl und Datum müssen unverändert bleiben. Aufwärmtag darf nicht zusätzlich zählen.
4. Über Historie/Kochbestätigung einen noch nicht archivierten Tag korrigieren bzw. ausschließen und Abgleich prüfen. Sortiermöglichkeiten testen.
5. Bei nächster regulärer Altdatenbereinigung Vorschau und Sicherung bestätigen; Summen müssen erhalten bleiben. Nicht allein für diesen Test eigene alte Daten löschen.

Keine neuen Google-Scopes, kein neuer Dienst, keine Produktivdatentests in CI.
