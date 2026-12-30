# A06 · Automatische gemeinsame Wochen-Einkaufsliste

> Versionshistorie. Die aktuellen Ergänzungen zu Einkauf, Planung, Abgleich und Sicherungen stehen in [v1.1.1](V111-WARTUNG.md).

App v0.6.0 · Datenmodell 5 · A05b v0.5.2 zusammengeführt, veröffentlicht und vom Nutzer freigegeben.

**Aktualisierung v0.7.0:** A06 ist grundsätzlich praktisch abgenommen. Die Einkaufsliste berücksichtigt nun nur Kochtage ab dem heutigen lokalen Kalendertag; vergangene Wochen sind leer, ohne die Planung oder gespeicherten Markierungen zu löschen. Undatierte Zusatzartikel bleiben bis zum Ende ihrer Woche sichtbar. Quellen enthalten Tag und kurzen Rezeptnamen. Bring!-Übergabe siehe [A07](A07-BRING.md). Ab v0.7.1 kann jede berechnete Einkaufszutat direkt wochenbezogen umbenannt oder in Menge/Einheit geändert werden (Schema 6); die Originalrezepte bleiben unverändert. Zwei Geräte vor Änderungen aktualisieren. Die nachfolgende Beschreibung dokumentiert den ursprünglichen Stand v0.6.0.

## Bedienung

1. **Einkauf** in der unteren Navigation antippen. Die gewählte Kalenderwoche entspricht dem Wochenplan; mit den Pfeilen bzw. „Diese Woche“ wechseln. Es werden alle Kochtage der gewählten Woche (auch bereits vergangene) berechnet, nicht nur zukünftige Tage. Keine Historie tatsächlicher Einkäufe.
2. Zutaten aus dem Wochenplan werden automatisch nach den geplanten Kochportionen berechnet. Den Haken entfernen, wenn der Vorrat reicht. Die betreffende Zutat bleibt sichtbar und kann wieder aufgenommen werden. „Vorräte zurücksetzen“ löscht nach Bestätigung nur die Vorratsmarkierungen dieser Woche. Andere Wochen bleiben unverändert.
3. **+ Zusatzartikel** für beispielsweise Baguette, Milch fürs Frühstück oder Haushaltsbedarf. Artikelname genügt, Mengen und Einheit optional. Antippen zum Bearbeiten/Löschen. Zusätzliche Mengen werden absichtlich separat aufgeführt, nicht stillschweigend mit Rezeptzutaten zusammengelegt.
4. **Liste kopieren** erzeugt Klartext, eine Zeile pro benötigtem Artikel, ohne ausgeschlossene Zutaten. Keine leeren Mengen als Null. Falls die Zwischenablage nicht zugänglich ist, zeigt die App den markierbaren Kopiertext an. Bring! bleibt die eigentliche Einkaufs-App. Eine automatisierte Übergabe wird erst in A07 geprüft; keine Garantie, dass Bring! mehrere kopierte Zeilen automatisch als einzelne Artikel erkennt.
5. Die beiden Geräte verwenden weiterhin dieselbe Google-Datei und denselben Abgleich. Bei abgelaufener Anmeldung erneut verbinden; offline gespeicherte Änderungen sind vorgemerkt. Kein neuer Picker/Google-Scope/Server nötig.

## Mengenregeln

- Zielmenge = im Rezept gespeicherte Basismenge × geplante Kochportionen / Basisportionen. Ein Kochtag mit vier Portionen und verknüpftem Aufwärmtag zählt einmal; auch bei Wochen- oder Jahreswechsel. Unabhängige Aufwärm-, Auswärts-, Baguette- und freie Tage zählen nicht. Benötigtes Baguette oder sonstige Artikel manuell ergänzen.
- Namen werden nach Leerraum, Unicode-NFC und deutscher Groß-/Kleinschreibung verglichen. Keine automatische Gleichsetzung von Synonymen, Singular/Plural, verschiedenen Zutatenformen (z. B. Zwiebeln vs. Frühlingszwiebeln). Einheit g/kg und ml/l inklusive ausgeschriebener Varianten wird konvertiert; identische Einheiten und wenige dokumentierte Schreibvarianten (Stück/Stk., EL/Esslöffel, TL/Teelöffel usw.) werden summiert. EL und TL, Masse und Volumen, Packungen mit unbekannter Größe etc. bleiben getrennt. Eigene Einheiten werden bei gleicher Bezeichnung addiert. Keine erfundenen Umrechnungsfaktoren.
- Die Rechnung erfolgt vor der Anzeige in g bzw. ml; große Summen werden in kg bzw. l dargestellt. Deutsche Dezimalkommas, bis zu sechs Nachkommastellen; sehr kleine positive Mengen als „< 0,000001“. Keine Rundung auf Packungsgrößen und keine implizite Aufrundung von Stückzahlen.
- Unbekannte Menge bleibt unbekannt; bei gleicher Zutat und Einheit werden bekannte Anteile summiert und „+ Menge offen“ angezeigt. Die App weist auf offene Tage und Kochtage ohne strukturierte Zutaten hin. Ohne Zutaten kann kein vollständiger Einkauf errechnet werden.
- Vorratsmarkierung bedeutet: Vorrat reicht für die **angezeigte Menge** in dieser Woche, nicht dauerhaft erzeugter Bestand. Sie wird beim Ändern der Menge oder Anzahl unbekannter Anteile nicht angewendet; der Artikel erscheint erneut mit Prüfhinweis. Wenn Name, Einheit und Mengenstatus später exakt übereinstimmen, gilt die vorhandene Markierung wieder, solange sie nicht zurückgesetzt wurde. Keine automatische Bestandsführung.

## Daten, Abgleich und Migration

Schema 5 ergänzt `shopping` nach Montag der Kalenderwoche. Pro Woche `excluded` (normalisierter Zutaten-/Einheitenschlüssel → Mengensignatur) und `extras` (eindeutige Artikel-ID → Name, Menge, Einheit). Die generierte Zutatenliste selbst wird nicht gespeichert und entsteht aus Rezept-/Planmodell bei jeder Darstellung. Schema 1–4 wird in-memory migriert; bisherige Importquittungen, Rezepte, Plan, Ratings, Synchronisation, Konflikte und Warteschlange bleiben erhalten. Schreiben erfolgt erst bei erfolgreicher Speicherung. Sicherungen aus Schema 5 nicht in ältere Versionen importieren.

Im vorhandenen Ereignisprotokoll gibt es neue, wochen- und artikelbezogene Slots für Vorrat (`x:`) und Zusatzartikel (`s:`). Unabhängige Änderungen können zusammengeführt werden; dieselbe identische einzelne Einkaufsaktion ist idempotent. Konkurrierende abweichende Änderungen am gleichen Artikel werden als Konflikt behandelt. Veraltete Markierungen können unabhängig von einer Planänderung synchronisieren, haben aber keine Wirkung bei abweichender Menge. Keine Änderungen an der eigentlichen Tabelle außerhalb des vorhandenen Protokolls, keine Anlage eines neuen Sheets. JSON-Sicherung enthält die Einkaufswochen und kann im Notfall wiederhergestellt werden. Fotos, Token, private Links und Produktivdaten bleiben außerhalb von GitHub.

**Wichtig:** Vor der ersten Einkaufsänderung beide Geräte auf v0.6.0 aktualisieren. Alte Apps kennen Schema 5 und neue Protokollslots nicht. Vorher JSON-Notfallsicherung auf beiden Geräten erstellen. Kein Löschen der App oder Browserdaten nötig.

## Abnahme

- Node: Mischmengen/Einheiten, unbekannte Anteile, unabhängige und verknüpfte Restetage über KW-Grenze, fehlende Zutaten, Vorratsabwahl/Änderungen, Zusatzartikel, Export, Schema-4-Migration und Warteschlange, Synchronisation und Konflikte, bestehende Logik/PWA.
- Chromium: mobile 393 und 320 px, Navigation, Einkaufsberechnung, Vorräte abwählen und wieder anzeigen, Zusatzartikel anlegen/bearbeiten, Kopiertext und Fallback, Sicherung und Import, Offline-Neustart, PWA-Update, zwei Browserprofile mit simulierter Google-API inklusive parallelem Vorrat/Zusatzartikel und Konflikt am selben Artikel.
- Manuell nach Merge/Pages: beide Versionen prüfen, Beispielwoche mit realen Rezeptzutaten (z. B. 500 g + 0,5 kg) und Aufwärmtag, Vorrat auf Gerät A abwählen, Zusatzartikel auf Gerät B ergänzen, Abgleich auf beiden Geräten, offline ändern und wiederverbinden. Kopierliste mit eigenen gewünschten Mengen vergleichen. Bring!-Anbindung erst in A07.
