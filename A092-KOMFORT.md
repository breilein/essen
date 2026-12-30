# v0.9.2 – Komfort vor A10

Ausgangslage: v0.9.1, PR #15 zusammengeführt. Keine A10-Vorschlagslogik, kein neuer Dienst.

## Bedienung

- Wochenplan: Start und Heute zeigen heute und kommende Tage. Mit den KW-Pfeilen vergangene Wochen oder durch Hin- und Zurückblättern vergangene Tage der aktuellen KW anzeigen. Mahlzeitenfarben am Datum sind auch in zukünftigen Wochen gleich, heute bleibt durch den Kartenrahmen hervorgehoben. Kleines 📖✏️ öffnet den Editor unabhängig von der Tagesplanung und den Zutaten-/Rezeptdetails.
- Baguette: exklusiv noch kaufen/vorhanden. Ältere Einträge ohne Status bleiben offen, mit Hinweis im Einkauf. Kaufstatus noch kaufen liefert einen Baguette-Artikel mit offener Menge (keine erfundene Stückzahl), vorhandene Baguettes keinen. Mehrere Kaufquellen werden gruppiert.
- Auswärts: exklusiv reserviert/noch nicht reserviert/keine Reservierung erforderlich, kein automatisches Buchen. Änderung in Planung oder direkt auf der Karte. Nicht gesetzter Status bleibt offen.
- Einkauf: ausgewählte KW als Startwoche; 3/5/7 Kalendertage ab heute bzw. Montag der zukünftigen KW. Ab 13 Uhr Ortszeit beginnt der Zeitraum morgen. Vergangene Wochen liefern keine Einkäufe. Alle angezeigten Tage haben Datum und Status, auch wenn sie keinen Einkaufsbedarf erzeugen. Tageselektion und Reichweite lokal; nach manueller Auswahl sind neu sichtbare Tage nicht automatisch ausgewählt, Alle auswählen setzt die Automatik zurück. Zusatzartikel bleiben der gewählten KW zugeordnet. Zutaten über KW-Grenzen werden gemeinsam dargestellt/exportiert, Anpassungen und Vorräte bleiben in der jeweiligen Quell-KW. Bei unterschiedlichen Einheiten getrennte Teilmengen. Der 13-Uhr-Wechsel wird bei Fokus, Sichtbarkeit oder spätestens beim 30-Sekunden-Timer der sichtbaren App aktualisiert; gespeicherte Pläne bleiben unverändert.
- Neues Gericht: Link eingeben, Mit ChatGPT aufbereiten, vorbereiteten Auftrag kopieren, ChatGPT öffnen (eigenes Konto, bei Bedarf Projekt auswählen), Auftrag einfügen und absenden. Antwort kopieren und über Fertiges Rezept importieren einfügen, Vorschau prüfen/übernehmen. Alternativ bestehender privater Rezepteingang mit bewusstem Auftrag im Chat. Kein Auslesen der ChatGPT-Sitzung, keine automatische Freigabe privater Daten, keine API-Nutzung. ChatGPT Plus allein gewährt dieser statischen PWA keine technische API-Berechtigung; eine direkte Integration bedürfte einer ausdrücklich unterstützten und eingerichteten Anbindung.

## Daten und Sync

Schema 8 validiert optionale `baguetteStatus` (buy/stock) und `reservationStatus` (booked/pending/none) nur für passende Mahlzeitentypen. Altstände 1–7 werden migriert; bisherige Plan-Slots behalten ihre ursprüngliche Form. Beide Status sind Teil des bisherigen Tages-Slots; gleichzeitige konkurrierende Änderungen desselben Tages werden wie bisher als Konflikt behandelt, unabhängige Tage zusammengeführt. Kein neues Google-Blatt oder Umfang. Vor Aktualisierung auf beiden Geräten vollständig abgleichen und JSON exportieren. Beide Geräte aktualisieren, erst dann neue Status setzen; ältere Clients verstehen neue Ereignisse nicht.

## Prüfung und Abnahme

- Elektronische Tests: Schema-7-Migration, Statusvalidierung, Protokoll-Slots, 12:59/13:00, Kalenderjahreswechsel, Baguette offen/kaufen/vorhanden, gemeinsame Anzeige und Quell-KW-Zuordnung.
- Browser: Mobile/320 px/Desktop, unabhängiger Editor, Statusradio, Farben, Zeitumschaltung, 3/5/7 Tage, ChatGPT-Auftrag mit korrektem Link. Bestandstests einschließlich Offline, Aktualisierung, Sicherung und simuliertem Google/Bring!.
- Geräteabnahme: auf Pixel 10/9 dieselbe Datei erhalten; Marc setzt Status, Nessi gleicht ab; je einmal umgekehrt. Zeitraum über Sonntag/Montag und 13:00 testen. Einen echten Rezeptlink über ChatGPT und Vorschau übernehmen; Bring!-Export prüfen. A10 erst nach Freigabe.
