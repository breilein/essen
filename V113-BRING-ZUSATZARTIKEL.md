# v1.1.3 – Zusatzartikel nach Bring!-Import

Nach Bereitstellung wie bisher den Rezeptimport in Bring! öffnen und die Artikel dort hinzufügen. Zurück im Wochenmenü **Import erfolgreich – Zusatzartikel entfernen** wählen (statt des bisherigen Import-beenden-Knopfs). Dadurch werden die exakt für diese Übergabe erfassten, unverändert gebliebenen Zusatzartikel aus der ursprünglichen KW gelöscht und die separate Drive-Datei bereinigt. Der lokale Löschvorgang wird wie bei der bisherigen Einzel-Löschung gemeinsam synchronisiert. Die ID, ursprüngliche KW, Werte und Datenfile-Zuordnung bleiben bis zur Bereinigung ausschließlich lokal in der Dateivormerkung; sie werden nicht an Bring! übermittelt. Ein später hinzugefügter oder geänderter Zusatzartikel bleibt bestehen. Rezeptzutaten, andere Wochen, Vorratsentscheidungen und bestehende Einkaufsstatuslogik bleiben erhalten.

Bring! liefert keinen Rückkanal zum erfolgreichen Import. Das Öffnen des Links, das Bereitstellen der Datei, das Abbrechen, die manuelle oder zeitgesteuerte Bereinigung ohne Erfolgsbestätigung und der Kopierexport löschen deshalb keine Zusatzartikel. Nach automatischer Dateibereinigung ohne Bestätigung bleiben sie ggf. zum manuellen Entfernen stehen. Die Bestätigung gilt für alle übergebenen Zusatzartikel: Bei nur teilweise erfolgtem Import stattdessen abbrechen und die übernommenen Artikel einzeln entfernen. Alte Übergabedateien ohne Vormerkung werden wie bisher bereinigt. Bei Speicherfehler bleibt die Vormerkung für erneut versuchte Bestätigung erhalten. Scheitert nur die Dateilöschung, bleibt der bestätigte Löschvorgang erhalten und die Dateibereinigung kann wiederholt werden.

## Abnahme
Vor Merge auf beiden Geräten abgleichen und JSON exportieren. Nach Merge und Pages auf beiden Geräten v1.1.3 aktualisieren.
- Mehrere Zusatzartikel (auch ohne Mengenangabe) plus Rezeptzutaten in Bring! übernehmen. Erfolgreichen Import im Wochenmenü abschließen: Zusatzartikel verschwinden auf beiden Geräten nach Abgleich.
- Zweiten Import vor oder nach Öffnen abbrechen: Zusatzartikel bleiben.
- Einen Zusatzartikel nach Bereitstellung ändern bzw. einen neuen hinzufügen: keine unbeabsichtigte Löschung.
- Bei Fehlern, Offline-Kopie und erneutem Start Schutzregeln prüfen. Automatisierte Browser-/API-Simulation ersetzt nicht den realen Bring!-Praxistest.
