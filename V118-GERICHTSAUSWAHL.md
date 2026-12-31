# v1.1.8 · Durchsuchbare Gerichtsauswahl

## Komfortänderung
Die lange native Auswahlliste beim Kochen und Aufwärmen im Wochenplan sowie bei der Kochbestätigung wurde durch ein sichtbares, durchsuchbares Feld ersetzt. Dieselbe Auswahlkomponente für alle drei Fälle. Ein Klick öffnet die alphabetische Trefferliste (zunächst acht), weitere Gerichte bei Bedarf. Eingeplante Gerichte werden vorausgewählt, können gezielt geändert oder gelöscht werden. Beim Tippen sind die drei Trefferarten priorisiert:

- Einzelner Buchstabe: Namensanfänge (alphabetisch).
- Mehrere Buchstaben/Wörter: am Namensanfang, dann beliebig im Namen; mehrere Begriffe müssen vorkommen, auch in anderer Reihenfolge.
- Danach Treffer über Zutaten oder Stichwörter (mit Kennzeichnung, z. B. „Zutat: Schupfnudeln“). Rezeptanleitungen und Quellen werden bei dieser zielgerichteten Auswahl bewusst nicht durchsucht.

Umlaute ohne Akzent bzw. als ae/oe/ue sowie ß/ss werden unterstützt, Schreibweisen und Originalnamen bleiben unverändert. Suche über den gesamten vorhandenen Bestand; acht Treffer pro sichtbarem Schritt. Der alte Suchindex der Sammlung bleibt in seiner bisherigen Funktion erhalten und wird um einen lazily aufgebauten Index für die zielgerichtete Auswahl ergänzt.

## Sicherheit und Bedienung
Nur ausdrücklich gewähltes Gericht wird mit seiner bisherigen ID übernommen, nicht der eingegebene Suchtext. Für Kochen/Kochbestätigung muss eine bestehende Auswahl erfolgen; Aufwärmen ohne Rezept bleibt möglich, aber nicht mit offenem, ungewähltem Suchtext. Pfeiltasten zur Treffer-Navigation, Eingabetaste bestätigt nur einen markierten Treffer, Escape kann bei geöffneter Liste auf die vorherige Auswahl zurückführen. Touch, Tastatur und Bedienhinweise/Status unabhängig von Farbe. Kein separater innerer Scrollbalken. Historische Kochbestätigungen mit inzwischen nicht mehr vorhandenem Rezept bleiben editierbar, ohne das Rezept neu anzulegen. Neue Gerichte direkt aus dem Plan anlegen funktioniert weiterhin. Zutaten-/Rezeptvorschau und Folgetagslogik verwenden die ausgewählte ID.

Keine Änderung des Datenformats (Schema 10), der Google-Datei, Rezepte, Freigaben, Bring!-Logik oder Synchronisation. Offline-fähiger implementierter Bestandteil des App-Shell-Caches. App-/SW-Version 1.1.8.

## Prüfung und Abnahme
Relevanz, Umlaut-/Schreibvarianten, Mehrwortsuche, 500er-Sammlung und historische Ausnahme in Node-Tests. Browserprüfung auf 320/393 px mit 127 Gerichten: erste acht Treffer, weitere laden, Anfangsbuchstabe und Namensbestandteil, Zutatentreffer, Touch, Tastatur, ungewählte Suche kann nicht speichern, Escape, vorausgewählte Aufwärmverknüpfung, freiwilliges Aufwärmen ohne Gericht, historische Kochbestätigung, Offline-Suche und -Planung. Bestehende Desktop-, Geräte-/Sync- und PWA-Tests benutzen nun die echte sichtbare Auswahl. Vor Merge CI abwarten; auf beiden Geräten JSON sichern und v1.1.8 installieren. Praktisch Weg Wochenplan → Kochen → „Schupf“ testen, Zutatenvorschau/Plan speichern und abgleichen; beide Geräte auch offline prüfen.
