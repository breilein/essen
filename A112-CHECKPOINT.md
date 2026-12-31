# A11.2 · Schneller gemeinsamer Datenabgleich (v1.1.4)
Stand 31.12.2026. A11.1 freigegeben. Schema 10, Speicherkennung, private Datei, Freigaben und Google-Scope unverändert.

## Was ändert sich?
- Der zuletzt bestätigte Datenstand einschließlich aller Revisionen, Konflikte und Importquittungen erhält eine SHA-256-Prüfsumme, gebunden an Datei-ID, Protokollanzahl und Protokollprüfsumme. Ältere lokale Metadaten ohne diese Prüfsumme werden einmalig vollständig neu berechnet. Die lokale Vorschau mit ausstehenden Änderungen ist nicht dieser bestätigte Stand.
- Bei weiteren Abgleichen werden alle Ereignisse unverändert gelesen und validiert, das bekannte Präfix geprüft und nur neue Änderungen auf den bestätigten Stand angewendet. Der ID-Index umfasst weiterhin auch das Präfix, damit Antwortverlust und wiederholte Übertragungen sicher behandelt werden. Lokale ausstehende Änderungen werden nie durch den Checkpoint ersetzt.
- Unter Daten & App → Gemeinsame Daten → Datenpflege & Beschleunigung → Protokoll zusammenfassen kann nach expliziter Bestätigung ein zusätzlicher Checkpoint in **derselben privaten Google-Datei** angelegt werden. Ein als Checkpoint markiertes Blatt wird bei Bedarf atomar aktualisiert. Der alte Datenstand und alle ursprünglichen Protokollzeilen bleiben unverändert. Ein neues Gerät kann den bestätigten Checkpoint als Startpunkt verwenden; bestehende Geräte behalten ihren unabhängig bestätigten Stand. Laufende neue Ereignisse bleiben im nachfolgenden Teil des Protokolls erhalten.
- Der Checkpoint enthält den zur bestätigten Präfix-Prüfsumme gehörenden Datenbestand, Revisionen, Importzeiten und sämtliche Quittungen; keine unaufgelösten Konflikte. Nach dem Schreiben wird er erneut gelesen und geprüft. Fehler, fremde/unklar markierte Blätter, widersprüchliche Ereignis-IDs oder geänderte bekannte Zeilen stoppen den Abgleich statt unbemerkt Daten zu ersetzen. Der Checkpoint ist kein Schutz gegen absichtliche Manipulation durch berechtigte Tabelleneditoren: Prüfsummen dienen der Integrität, nicht der Authentifizierung.
- Die bisherige aktive Schreibgrenze (11.980 Ereignisse) gilt nach einem bestätigten Checkpoint für den noch nicht zusammengefassten Teil. Sicherheitsgrenze für das vollständige Protokoll weiterhin endlich: 80.000 Ereignisse (Schreibstopp 20 früher). Der Checkpoint ist auf 4 MB JSON und 401 Tabellenzeilen begrenzt; ein zu großer/fehlgeschlagener Schreibvorgang löscht nichts.

## Messung
`node benchmarks/incremental.cjs` nutzt den gleichen künstlichen Bestand wie A11.1 (500 Rezepte, 10 Jahre, 10.961 ursprüngliche Ereignisse). Der bereits bestätigte Ausgangsstand wird unabhängig durch die Fixture erzeugt, nicht durch Annahmen über die reale Tabelle. Einmalige lokale Node-Messung, ohne Google-Netzwerkzeit, mit simuliertem vollständigem Lesen:
- A11.1 vollständiger Neuaufbau: 363,80 s (frühere Messung).
- Unverändert: 1,87 s, 0 neu angewendete Ereignisse.
- Ein neues Ereignis: 1,12 s, 1 neu angewendetes Ereignis.
- Neues Gerät mit Checkpoint und einem neuen Ereignis: 0,68 s, 1 neu angewendetes Ereignis.
Die Ergebnisse der beiden inkrementellen Wege sind exakt gleich und entsprechen dem erwarteten aktualisierten Bestand. Messwerte sind keine Garantie für Pixel-Geräte oder Google-Antwortzeit.

## Grenzen und Wiederherstellung
Bewusste konservative Entscheidung: **kein physisches Archivieren/Löschen und noch kein reiner Delta-Netzwerkabruf**. Die ursprünglichen Zeilen werden zur Erkennung von Änderungen außerhalb der App weiterhin heruntergeladen und gehasht. Deshalb bleiben Übertragungsmenge, Validierungsdauer und privater Tabellenumfang vom Alter abhängig; das teure vollständige Replay entfällt im Regelfall. Ohne Checkpoint kann ein neues Gerät weiterhin einen vollständigen Neuaufbau benötigen. Kein Eingriff in die Kochhistorie, Pläne oder Einkaufsdaten. A11.3 behandelt gezielt die Aufbewahrung; eine physische Protokollrotation und reduzierte Netzwerklast erfordern eine weitere Freigabe und getestete koordinierte Umschaltung. Bei einem beschädigten Checkpoint oder blockierter Wartung zuerst beide Geräte sichern und Wartung klären, niemals Protokollzeilen manuell löschen.

## Abnahme auf beiden Geräten
1. Auf beiden Geräten eine JSON-Sicherung herunterladen. Nach Merge/Pages v1.1.4 auf beiden Geräten installieren, App neu öffnen.
2. Auf beiden Geräten Google verbinden und „Jetzt abgleichen“ auslösen. Der erste Abgleich eines alten Stands kann noch dauern. Rezeptzahl, Favoriten, Plan und Einkauf vergleichen.
3. Auf einem Gerät „Datenpflege & Beschleunigung“ öffnen, „Protokoll zusammenfassen“ anklicken; Bestätigung erst nach Sicherung und Aktualisierung beider Geräte. Auf Bestätigung der App warten. Das Blatt mit dem Originalprotokoll bleibt unverändert.
4. Zweites Gerät manuell abgleichen; beide sollten die zusammengefassten Einträge anzeigen. Testweise einen Favoriten offline ändern, wieder verbinden und auf dem zweiten Gerät kontrollieren. Danach bei Bedarf zurückändern.
5. Tests/CI sind mit synthetischen Daten und simulierter Google-API; echte Geräte/Google-Datei sowie Pages erst nach Merge praktisch abnehmen.

## Korrektur v1.1.5 (31.12.2026)
Die Live-Abnahme von v1.1.4 meldete wiederholt HTTP 400 bei der Checkpoint-Anlage. Die feste ID kollidierte nachweislich mit dem bestehenden privaten Blatt App_Profil. Die App ermittelt nun sämtliche belegten Tabellenblatt-IDs und wählt eine freie ID; bestehende Checkpoints werden ausschließlich anhand ihres Blattnamens und Markers erkannt. Eine zwischenzeitlich belegte ID wird nach erneuter Metadatenprüfung einmal sicher neu vergeben. Andere HTTP-400-Fehler werden gezielt als Checkpoint-Fehler erklärt. Keine Änderungen an Profil, Rezeptimport, Protokoll, Dateifreigaben oder Schema. Neue API-Regressionstests und Browser-Simulation mit der Kollision. Nach Merge und Aktualisierung beider Geräte Checkpoint erneut anlegen; zweites Gerät abgleichen. A11.3 erst nach erfolgreicher Praxisabnahme.
