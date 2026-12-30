# A05b – Rezeptimport (v0.5.0)

## Zweck und Bedienung

Einzelne oder mehrere Rezepte aus Weblinks, Fotos, PDF oder Text in ChatGPT aufbereiten lassen. Die PWA enthält **keinen** KI-Dienst, kein externes Rezept-Scraping, keine kostenpflichtige Schnittstelle. ChatGPT prüft die Quelle, überträgt Zutaten als Fakten und fasst Zubereitung in eigenen kurzen Stichpunkten zusammen. Unleserliches oder Unbekanntes nicht erfinden; Menge oder Zeit als `null`, unklare Basisportionen ebenfalls `null` und Prüfhinweis. Persönliche Angaben, Fotos und komplette fremde Rezepttexte nicht ins Repository übernehmen.

1. Beide Geräte nach Merge und Pages-Veröffentlichung unter **Daten & App** auf v0.5.0 aktualisieren. Vorher sichern; gemeinsame Tabelle weiterverwenden, nicht neu verbinden. Alte v0.4.0-Geräte können neue Importquittungen im Protokoll nicht interpretieren; daher zuerst beide aktualisieren.
2. ChatGPT bitten, Rezept(e) vorzubereiten und in das Blatt **Rezepteingang** der privaten produktiven Google-Tabelle einzutragen. Google-Verbindung nötig, ggf. alternativ das Rezeptpaket als Text bereitstellen lassen.
3. In der PWA **Gerichte → Rezepte importieren**. Bei bestehender Google-Anmeldung wird der Eingang gelesen, andernfalls über **Google-Verbindung** anmelden, dann erneut öffnen. Fehlt das Blatt, kann es per **Rezepteingang einrichten** angelegt werden.
4. Namen, Quelle, Basisportionen, Zutaten und Stichpunkte in der Vorschau prüfen. Neue eindeutige Vorschläge sind vorausgewählt, Prüfhinweise und mögliche Duplikate nicht. Fehlende Basisportionen anhand der Vorlage ergänzen. Unbekannte Mengen bleiben unbekannt. Bei bewusst gewollten Dubletten zusätzlich „Trotzdem als neues Gericht übernehmen“ bestätigen. Vorschläge mit ungültiger ID oder geändertem Inhalt einer bereits bearbeiteten ID werden nicht übernommen.
5. **Ausgewählte übernehmen**. Die Auswahl wird lokal in einer Speicherung übernommen und bei gemeinsamer Nutzung pro Rezept als atomare Änderung in die normale Warteschlange gelegt. Nach Abschluss erscheint das Gericht in der Sammlung und kann regulär angepasst werden. **Ausgewählte verwerfen** ist eine bestätigungspflichtige, gemeinsame Quittung; bloßes Abwählen lässt den Vorschlag offen.
6. Alternative: **Alternativ Rezeptdaten einfügen (auch offline)** öffnen, vollständiges JSON-Paket einfügen → Vorschau → übernehmen. Keine Datei nötig. Bei nicht erlaubtem Clipboard-Lesezugriff manuell in das Textfeld einfügen.

## Vertrag mit ChatGPT / anderen Importwerkzeugen

Ziel ausschließlich das Blatt `Rezepteingang` in der bestätigten privaten Produktionsdatei. Nicht die A03-Testdatei, nicht `Wochenmenue_Protokoll`. Kein Datei-ID-/Token-/API-Key-Eintrag im Code. Vor Schreiben Metadaten und Kopfzeile prüfen. Nie die bestehende Tabelle ersetzen oder Freigaben ändern. Wenn nötig das Blatt mit 5 Spalten, 1002 Zeilen und fixierter Kopfzeile neu anlegen; nicht in ein bestehendes anders benanntes Blatt schreiben. Nur neue Zeilen anhängen, A:E als **RAW-Text**, keine Formeln. Nach Schreiben Zeilen exakt zurücklesen. Dieselbe Import-ID bei unveränderter Wiederholung verwenden; bei neuer, bewusst geänderter Fassung neue ID verwenden. Keine IDs bereits bearbeiteter Vorschläge ändern oder wiederverwenden. Vor erneutem Anhängen vorhandene ID-Spalte begrenzt prüfen. Der Eingang ist ein Vorschlagsbereich, keine Rezeptdatenbank.

Exakte erste Zeile:
```json
["WOCHENMENUE-REZEPTEINGANG-1","Gericht","Rezeptdaten (JSON)","Quelle","Prüfhinweise"]
```

A = Import-ID (8–101 Zeichen, ASCII-Buchstaben/Ziffern, Bindestrich/Unterstrich; beginnt alphanumerisch; keine reservierten Objektnamen), B = Titel (identisch zum JSON), C = ein JSON-Objekt, D = menschenlesbare Quelle, E = Prüfhinweise. Die App nutzt A–C als verbindliche Daten; D/E sind nur Übersicht. Hinweise auch in `warnings` erfassen. Der folgende fiktive Datensatz dient nur als Formatspezifikation (keine echten privaten Rezepte):

```json
{
  "format":"wochenmenue-rezepte-v1",
  "records":[{
    "importId":"beispiel-0001",
    "name":"Testgericht",
    "category":"Vegetarisch",
    "basePortions":4,
    "minutes":30,
    "activeMinutes":10,
    "source":"Eigene Notiz",
    "sourceUrl":"",
    "sourcePage":"",
    "ingredients":[{"name":"Testzutat","amount":200,"unit":"g"},{"name":"Salz","amount":null,"unit":""}],
    "tags":["schnell"],
    "notes":"- Zutaten vorbereiten.\n- Zubereiten.",
    "warnings":[]
  }]
}
```

Beim Tabellenimport pro Zeile nur das einzelne Objekt aus `records` in C; beim Einfügen das gesamte Paket. Pflichtfelder: Import-ID, Name, Kategorie aus App-Liste, Gesamtzeit (auch null), Quelle (auch Leerstring), Basisportionen (auch null). Aktive Zeit, Zutaten, Tags, Link, Seite, Notizen und Warnungen optional; bei Angabe valide. Mengen positive Zahlen oder null, Einheiten Freitext, 1–24 Basisportionen, keine umgerechneten Mengen erfinden. Angabe `warnings` für Unklarheiten; Favoriten, Bewertungen und interne Gerichts-ID werden nicht vom Lieferanten übernommen. Maximal 100 Vorschläge pro Übernahme, 1000 Zeilen im Blatt, 45.000 Zeichen je JSON-Zelle, 1 MB eingefügter Text. Keine automatisierte Archivierung; bei Erreichen der Grenze erst Wartungsstrategie klären. Der Eingang bleibt unverändert, auch nach Annahme.

## Konsistenz und Sicherheit

Schema 4 ergänzt `imports` (Import-ID → Quittung mit SHA-256 des normalisierten Vorschlags, Status, deterministischer Rezept-ID und gewählten Basisportionen). V1/V2/V3 werden beim Lesen migriert, vorhandene V3-Ereignisse bleiben kompatibel; alter Code kann V4 nicht lesen. Neue Quittungen werden gemeinsam über `i:<Import-ID>` synchronisiert. Die Annahme eines identischen Vorschlags mit gleichen Basisportionen auf zwei Geräten ist idempotent; spätere Rezeptlöschung bleibt bestehen. Abweichende Annahme/Verwerfung oder Portionsentscheidung wird als Konflikt behandelt. Anderslautende IDs mit ähnlichem Namen (normalisiert) oder gleicher URL (ohne gängige Trackingparameter) erzeugen einen Hinweis, keine automatische Löschung. Bei verschiedenen IDs und zeitgleichem Offline-Import kann ein fachliches Duplikat trotzdem entstehen; nach Synchronisation manuell prüfen. Die Quittungen bleiben bei Rezeptlöschung erhalten. Der Import überschreibt keine Gerichte, der Wochenplan bleibt unverändert. Vorgehen zur Konfliktauflösung und zu Sicherungen wie A05a; bei unklarer Synchronisation zunächst abgleichen.

## Prüfliste

- Node-Tests zu Migration, Format, Fehlerfällen, Mengen, Dubletten, gemeinsamem Quittungsstatus, Konflikten, Warteschlange, Löschung und altem Protokoll.
- Chromium mit simulierter Google-API: Anlage des Eingangs, Vorschau, paralleler Google- und Offline-Zwischenablageimport, Deduplikation, Verwerfen. Bestehende Browser-, A03- und A05a-Szenarien unverändert prüfen.
- Live nach Veröffentlichung: beide Versionen 0.5.0 prüfen; Eingang in bestehender Tabelle öffnen; drei vorbereitete Beispiele prüfen, einzeln oder gesammelt übernehmen; auf Gerät 2 nach Abgleich sichtbar; wiederholtes Abrufen zeigt keine erneute Übernahme; offline lokale Nutzung testen. Nicht mit simulierten Tests verwechseln.


## Komfort-Update v0.5.1

- Nach einem vollständigen App-Neustart steht **Mit Google verbinden** bzw. **Mit bisherigem Konto verbinden** direkt auf dem Wochenplan. Einmal nach dem Update normal das richtige Google-Konto wählen. Über die vorhandene Drive-API (`about.get`, nur `user(emailAddress)` mit unverändertem `drive.file`-Scope) wird das tatsächlich autorisierte Konto ermittelt. Es wird nur die E-Mail als Login-Hinweis lokal gespeichert, kein Token und kein Passwort. Die E-Mail ist an die eingetragene OAuth-Client-ID gebunden. Bei erneutem Verbinden werden `login_hint` und `prompt: ""` verwendet; das bisherige Konto wird vor Freigabe des Tokens erneut geprüft. Bei Abweichung oder fehlender Verifikation kein Abgleich mit dem voreingestellten Konto; unter Daten & App bewusst **Konto auswählen**. Falls die E-Mail bei der expliziten Auswahl nicht verfügbar ist, funktioniert der Zugriff weiterhin ohne gespeicherten Hinweis. Google entscheidet, ob ein Dialog, eine Anmeldung oder erneute Einwilligung erforderlich ist. Keine stille Daueranmeldung, kein Refresh-Token, kein Server, kein erweiterter Scope.
- Nach einem erfolgreichen Datenabgleich liest die App beim Start bzw. nach Anmeldung und danach frühestens im Abstand von 60 Sekunden den vorhandenen Rezepteingang; nur im Vordergrund und bei Internet und gültigem Token. Ein Hinweis zeigt neue, noch nicht quittierte gültige Vorschläge; **Vorschläge prüfen** öffnet die aktuelle Vorschau. Die eigentliche Übernahme bleibt eine bewusste Auswahl. Bei Fehlern im Eingang bleibt der Planabgleich unabhängig; manueller Abruf zeigt Details. Die Prüfung erstellt nie automatisch ein Tabellenblatt oder eine neue Datei.
- **Dauerhaft dieselbe Google-Datei:** Dateien werden nur bei ausdrücklich bestätigter Erst-Einrichtung erstellt. Bei vorhandenem Tabellenlink wird diese Aktion gesperrt; nach „Nur lokal weiterarbeiten“ bleibt der bisherige Link für die Wiederverbindung erhalten. App-Update, Rezepteingang, Wochenplan und reguläre Datenänderungen verwenden dieselbe Datei-ID. Die bestehende Drive-Freigabe an das zweite Konto bleibt erhalten. ChatGPT ergänzt ausschließlich neue Zeilen im bestehenden Blatt `Rezepteingang`. Bei einem fehlenden Blatt darf dieses innerhalb der bestehenden Datei nach ausdrücklicher Nutzeraktion angelegt werden.
- Praxisprüfung: beide Geräte auf v0.5.1 aktualisieren, einmal Google-Konto autorisieren; App vollständig schließen und wieder öffnen. Verbindungsbutton antippen, prüfen, dass Google das bisherige Konto berücksichtigt und kein neuer File-Picker nötig ist. Unter Daten & App kann das Konto ausdrücklich neu gewählt werden. Prüfen, ob neue Rezeptvorschläge nach dem Abgleich erscheinen, das Banner nach Übernahme auf beiden Geräten verschwindet und Offline-Nutzung weiterhin möglich ist.


## Komfort-Update v0.5.2

- PR #7 war noch nicht zusammengeführt; v0.5.2 enthält v0.5.1 vollständig. Zuerst Sicherung erstellen, PR nach grünen Prüfungen zusammenführen, Pages-Veröffentlichung abwarten, beide Geräte über „Auf Aktualisierung prüfen“ aktualisieren. Alte App-Versionen können die neue Mahlzeit und erweiterte Importquittungen nicht sicher synchronisieren.
- Vorschau: „Rezept bearbeiten“ aufklappen (bei Warnungen automatisch offen), Angaben korrigieren, Zutaten ergänzen/entfernen und den Vorschlag auswählen. Keine Änderungen am ursprünglichen Eingang. Nur die validierte korrigierte Fassung wird übernommen; die Prüfhinweise sind nicht Teil des Rezepts. Die Originalprüfsumme bleibt in der Quittung; eine zusätzliche Prüfsumme der übernommenen Fassung erlaubt Deduplikation auch bei zeitgleicher identischer Korrektur. Unterschiedliche Korrekturen führen zu einem Synchronisationskonflikt. Die Annahmezeit dient der Sortierung; bereits vorhandene Quittungen bleiben kompatibel und verwenden bei fehlender Zeit die Protokollzeit, falls vorhanden, sonst alphabetische Reihenfolge hinter datierten Importen. JSON-Sicherung bleibt erhalten.
- Gerichte: letzte Importe (manuell angelegte Gerichte danach), alphabetisch, Favoriten zuerst oder nur Favoriten. Wochenplan: vergangene geplante Tage grau und „Erledigt“ (rein zeitlich, keine Bestätigung tatsächlich gekocht), vergangene offene Tage „Vergangen · offen“. Heutige und zukünftige offene Tage hellrot; weiterhin editierbar. Baguette wie ein Tag ohne eigene Zubereitung (keine verknüpften Reste oder Rezeptmenge). Zahnrad oben für Daten & App.
- Optional privates Headerfoto: in der bestehenden produktiven Google-Tabelle das optionale Blatt `App_Profil`, Zelle A1 mit Marker `WOCHENMENUE-PRIVATFOTO-1`, A2 mit verkleinertem JPEG als Data-URL. Die App akzeptiert nur das begrenzte JPEG-Format, lädt nach erfolgreichem Abgleich im Vordergrund und bewahrt das Bild separat lokal (auch offline). Beim Trennen der Datei wird der lokale Bildcache entfernt; bei fehlendem Blatt bleibt das normale App-Symbol. Foto ist nicht Teil der JSON-Rezeptsicherung oder des GitHub-Codes. Keine neue Tabelle, keine zusätzliche Freigabe und kein neuer OAuth-Scope.
- Geräteabnahme: Version 0.5.2 auf beiden Smartphones prüfen; mit Google verbinden, Kopfbild und Offline-Neustart prüfen; Importmenge vor Übernahme korrigieren, Synchronisation auf dem zweiten Gerät kontrollieren, Sortierungen, Zahnrad sowie vergangene/offene Tage und Baguette ausprobieren.

### Nachtrag v0.9.3

Der Zwischenablageimport akzeptiert unverändertes JSON, einen vollständigen JSON-Codeblock sowie das bekannte ChatGPT-Kopierformat mit HTML-Leerzeichen am Zeilenanfang und Markdown-Backslashes an Strukturzeilenenden. Ein kopierbedingt maskierter HTTP(S)-Doppelpunkt im Feld sourceUrl wird ausschließlich bei erkanntem Kopierformat bereinigt. Keine umfassende Reparatur von ungültigen Daten; dieselbe strenge Paket-, Rezept- und Duplikatprüfung und Importvorschau. Der vorbereitete Auftrag verlangt einen einzigen JSON-Codeblock. In ChatGPT möglichst die Kopier-Schaltfläche direkt am Codeblock nutzen.

### Nachtrag v0.9.4

Bei einem einzelnen neuen Vorschlag wird die Auswahl automatisch gesetzt, auch bei Prüfhinweisen. Bei mehreren direkt eingefügten JSON-Rezepten werden vollständige eindeutige Vorschläge einschließlich Prüfhinweisen vorausgewählt; beim Google-Posteingang bleibt die bisherige vorsichtige Standardauswahl für Stapel bestehen. Ein einzelner Vorschlag mit unbekannten Basisportionen oder möglichem Duplikat kann vorausgewählt sein, bleibt aber bis zur Klärung nicht übernehmbar. Hinweise werden weiterhin angezeigt und nicht dauerhaft als Rezeptdaten gespeichert. Die eigentliche Übernahme bleibt ein bewusster Klick. Der Fußbereich benennt Sperrgründe bzw. Auswahl und Anzahl der Prüfhinweise; Fehler beim Speichern werden dort angezeigt. Die App versucht den GPT-Auftrag beim Klick auf Mit ChatGPT aufbereiten direkt zu kopieren, mit manueller Alternative, falls der Browser dies verweigert.
