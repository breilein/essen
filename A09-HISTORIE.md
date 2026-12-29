# A09 · Wünsche und Kochhistorie – v0.9.0

## Bedienung

- Gerichte → Gericht bearbeiten → Wunsch Person 1/2 (mit privat hinterlegten Namen). Beide Wünsche sind unabhängig, können auch beide gesetzt oder entfernt werden. Wunschfilter in der bisherigen Sortierung; Herz bleibt gemeinsamer Favorit, Bewertung bleibt 1–10 je Person, „–“ bedeutet nicht bewertet. Kein stilles Zurücksetzen nach Kochbestätigung.
- Wochenplan → einen gespeicherten Kochtag bis heute öffnen → „Tatsächlich gekocht bestätigen“. Gespeichertes Gericht und geplante Portionen werden lediglich vorgeschlagen. Das ausdrückliche Speichern ist die Bestätigung. Nicht gespeicherte Planänderungen werden nicht erst als tatsächliches Kochen übernommen. Vergangene geplante Tage tragen nur „Vergangen · geplant“; Aufwärmtage, Baguette, Auswärtsessen und freie Tage zählen nie automatisch.
- Historie → + Gekocht für ungeplantes Kochen oder rückwirkende Erfassung. Ein tatsächliches Mittagessen je Datum (bewusste Beschränkung auf den gemeinsamen Haushalt); keine Bestätigung in der Zukunft. Bei abweichendem Essen Gericht/Portionen ändern, optionale Notiz ergänzen. Einträge antippen zum Korrigieren bzw. nach Rückfrage entfernen. Ein zweiter Eintrag am selben Datum wird nicht still überschrieben. Plan, Einkaufsberechnung und Bring!-Daten werden nie durch Kochbestätigungen verändert.
- Historie: absteigend nach Datum, Gesamtzahl und aktueller Monat, Suche (historischer und aktueller Name sowie Notiz), jeweils 40 Einträge mit „Weitere Einträge“. Je bestätigter Zubereitung: Datum, Name, Portionen, Notiz, aktueller Bewertungsstand (keine historische Bewertung erfunden). Bei vorhandenen Gerichten Häufigkeit und letzte bestätigte Zubereitung in der Sammlung. Ein gelöschtes Gericht bleibt mit dem ursprünglichen Namen und Portionen in der Historie. Kein automatischer Rückschluss aus alten Plänen.

## Modell und Synchronisation

Schema 7 erweitert die vorhandene lokale Datei um `wishes` (Rezept-ID → zwei unabhängige boolesche Wünsche; beide false wird nicht gespeichert), `cooked` (lokales Kalenderdatum → Rezept-ID, Namenssnapshot, tatsächliche Portionen, Notiz) und `recipeLinks` (alte Inspirations-ID → importierte Rezept-ID). Die letzte Angabe erhält bei expliziter Vervollständigung die historische Zuordnung auch für zeitgleich offline hinzugekommene Kochbestätigungen, ohne den historischen Namen umzuschreiben. Eine bestehende Alias-ID wird beim erneuten Merken nicht wiederverwendet. Wünsche werden beim Import atomar umverknüpft; beim Löschen des Gerichts bewusst entfernt. Historie ist davon unabhängig. Die Alias-Ziel-ID ist über die bestehende akzeptierte Importquittung abgesichert.

Alte Schemata 1–6 migrieren beim Lesen auf 7 mit leeren neuen Feldern; gespeicherte Altplanung, Favoriten/Bewertungen, Einkaufsdaten, Importquittungen, Synchronisationsbasis und ausstehende Ereignisse bleiben erhalten. Keine Rückdatierung. Speichern erst nach validierter erfolgreicher localStorage-Transaktion. Sicherung enthält neue Felder; Rohdatenrettung und vorhandene Sync-Recovery erhalten. Die Google-Datei, Berechtigungen, OAuth-Scopes, Protokollkopf und private Profile bleiben unverändert.

Neue Protokollslots: u:/v: je Rezept/Person (true oder fehlend), h: je Datum, l: je alte Rezept-ID. Unabhängige Wünsche und Kochdaten werden zusammengeführt. Identische einzelne gleichzeitige Kochbestätigungen/Wünsche sind idempotent, unterschiedliche Angaben desselben Datums führen zur bewussten Konfliktwahl. Ein gleichzeitig gelöschtes Wunschgericht erzeugt bei noch vorhandenem Wunsch einen Konflikt statt stiller Löschung. Bei erster Zusammenführung fehlende Wunschmarkierungen werden wie andere fehlende Slots behandelt, nicht als expliziter Löschbefehl. Die Datumsgrenze wird bei der Erfassung lokal geprüft, nicht beim Replay (Gerätezeit darf keine rückwirkenden Protokollfehler auslösen). Bestehende Kapazitätsgrenzen des Protokolls bleiben; langfristige Wartung gehört zu A10.

## Abnahme vor A10

1. Beide Geräte vollständig abgleichen, offene Konflikte lösen, JSON-Sicherung auf beiden exportieren. Nach Merge und grünem Pages-Deployment beide Geräte aktualisieren (Daten & App → Aktualisierung suchen); nicht zur alten App zurückwechseln, sobald Schema 7 verwendet wird.
2. Je einen Wunsch markieren, mit getrennten Konten abgleichen, Wunschfilter und vorhandene Favoriten/Bewertungen prüfen.
3. Einen vergangenen Kochtag ohne Bestätigung öffnen: Historie unverändert. Tatsächliches Kochen bestätigen, Aufwärmtag nicht mitzählen. Dann Plan ändern/löschen: Historie unverändert. Bestätigung korrigieren, entfernen, ungeplantes Kochen nachtragen.
4. Offline je Gerät unabhängig Wünsche setzen, neu starten, wieder anmelden/abgleichen. Abweichende Bestätigungen desselben Datums bewusst im Konfliktdialog auflösen. Rezeptverweis mit Historie später per Import vervollständigen; Häufigkeit bleibt zugeordnet.
5. Einkauf, Bring!, Inspiration, Profil, Import und Offline-Start prüfen. Keine Produktivdaten in Tests. Node- und Chromium-CI (320/393 px Mobil, 1280 px Desktop, inkl. simulierter Google-API) sind keine reale Geräte-/Google-/Bring!-Abnahme.

Erst nach ausdrücklicher Freigabe A10 bearbeiten.
