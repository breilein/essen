# v1.1.2 – Zuverlässige Wochenvorschläge

- Bei Auswahl und Abwahl eines der nächsten sieben Tage werden die Vorschläge automatisch neu berechnet. Auch Änderungen am Zeitlimit und an der Restetag-Option aktualisieren die Vorschau sofort. „Neu berechnen“ bleibt als bewusste Rückkehr zur ersten Variante verfügbar.
- Bei zwei aufeinanderfolgenden Tagen bedeutet eine aktivierte Restetag-Option nach wie vor, dass ein Gericht mit vier Portionen und ein Aufwärmtag möglich sind. Für zwei eigenständige Gerichte die Option deaktivieren. Bei nicht aufeinanderfolgenden Tagen sind es immer zwei eigenständige Kochvorschläge, sofern beide Tage befüllbar sind.
- Die Übernahme ist nur bei einer vollständigen, aktuellen Vorschau möglich. Bei zu wenigen passenden Gerichten nennt die App die Ursache bzw. die verfügbare Zahl befüllbarer Tage; Zeitbeschränkungen werden nicht eigenmächtig gelockert.
- Der Kochtag einer verbundenen Planung zeigt den zusätzlich erforderlichen Aufwärmtag an. Falls eine Auswahl ihn nicht umfasst, erscheint der konkrete Hinweis direkt bei der Übernahme. Andere Mahlzeiten und die bisherigen Speicherdaten bleiben unangetastet. Eingekaufte und gekocht bestätigte Tage sind weiterhin geschützt, ebenso deren geschützte Verknüpfungen.
- Bei Datumswechsel oder neuer Datenlage wird der offene Entwurf aktualisiert. Ist ein markierter Tag nicht mehr wählbar, muss die gesamte Tagesauswahl erneut getroffen werden. Kein unbemerkter Wechsel von zwei Tagen auf einen. Übernahme und bewusste Bestätigung eines Ersatzes bleiben erforderlich. Kein neuer Server, keine KI-Anbindung, keine Schemaänderung (10), unveränderter Google-Abgleich.

## Geräteabnahme
Vor dem Merge beide Geräte abgleichen und eine private JSON-Sicherung exportieren. Nach grünem CI und Pages-Veröffentlichung auf beiden Geräten in Daten & App auf v1.1.2 aktualisieren.

1. Einen Tag markieren, zweiten beliebigen freien Tag hinzufügen, abwählen, anderen Tag auswählen. Die Vorschau und der Übernahmeknopf reagieren ohne weiteren Klick.
2. Zwei aufeinanderfolgende Tage mit und ohne Restetag-Option sowie ein enges und ein aufgehobenes Zeitlimit testen.
3. Einen bereits belegten Kochtag mit verknüpftem Aufwärmtag auswählen; zuerst falschen Tag, dann den passenden Aufwärmtag markieren. Die Übernahme muss erst nach zulässiger vollständiger Vorschau und Bestätigung möglich sein.
4. Ein mit „eingekauft“ markiertes Gericht muss gesperrt bleiben. Bei einem Abbruch dürfen sich die bisherigen Mahlzeiten nicht ändern.
5. Übernahme auf dem zweiten Gerät kontrollieren, auch nach Offline-Planung mit anschließendem Abgleich. Automatisierte Tests verwenden künstliche Daten; die reale gemeinsame Nutzbarkeit wird auf beiden Geräten geprüft.
