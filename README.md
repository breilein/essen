# Unser Wochenmenü – v1.2.0

**Aktueller Stand** · [Automatische Kochstatistik (v1.2.0)](V120-KOCHSTATISTIK.md), [Online-Rezepte und Sammelaufbereitung (v1.1.9)](V119-ONLINE-REZEPTE.md), [Durchsuchbare Gerichtsauswahl (v1.1.8)](V118-GERICHTSAUSWAHL.md), [A11.5 Abschlussprüfung und Wartungsplan](A115-ABSCHLUSS.md), [Ansichts- und Speicheroptimierung (v1.1.7)](A114-ANSICHTEN.md), [Altdatenbereinigung (v1.1.6)](A113-AUFBEWAHRUNG.md), [Checkpoint-Korrektur (v1.1.5)](A112-CHECKPOINT.md), [Bring!-Zusatzartikel (v1.1.3)](V113-BRING-ZUSATZARTIKEL.md), [Korrektur der Wochenvorschläge (v1.1.2)](V112-WOCHENVORSCHLAEGE.md) und [Wartungsupdate, Migration auf Schema 10 und Geräteprüfung (v1.1.1)](V111-WARTUNG.md). Die versionsbezogenen Abschnitte unten dokumentieren die Entwicklung.

Private Haushaltsanwendung zur wöchentlichen Planung des warmen Mittagessens.
Diese Version enthält einen Wochenplan, eine erweiterte Gerichtesammlung mit strukturierten Zutaten, Portionsberechnung, Suche und Quellen, das Vier-Portionen-System mit verknüpftem Aufwärmtag, lokale Speicherung, gemeinsame Google-Synchronisation, Favoriten, zwei freiwillige Bewertungen, den Rezept-Sammelimport und JSON-Notfallsicherungen.

## Start

- Für eine lokale Ansicht ZIP entpacken und `index.html` öffnen. Die Browser können Dateizugriff und lokalen Speicher unterschiedlich behandeln. Zuverlässiger: im entpackten Verzeichnis `python3 -m http.server 8000` starten und http://localhost:8000 öffnen.
- Für GitHub Pages die Dateien im öffentlichen Repository in dessen Wurzel ablegen, unter Settings → Pages → Deploy from a branch → main / (root) bereitstellen. Die PWA wird über die HTTPS-Adresse installiert.
- In der PWA „Daten & App“ für Sicherung/Import öffnen. Import ersetzt einen rein lokalen Datenstand erst nach Bestätigung. Vorher sichern. Für die gemeinsame Nutzung siehe A05a unten.
- Bei einer späteren Bereitstellung unter einer anderen Webadresse entsteht ein eigener Browser-Speicher. Eine zuvor lokal exportierte Sicherung kann dort importiert werden.

## Projektstruktur

`index.html` enthält die Oberfläche, `css/app.css` das Design, `js/core.js` die Daten- und Kalenderlogik, `js/app.js` die Bedienlogik. Manifest, Service Worker und Icons bilden die PWA-Basis. Keine externen Laufzeitbibliotheken für die lokale Anwendung; Google Identity Services und Picker werden nur für den Online-Abgleich geladen.

## Planung

Standard: vier Portionen, auf Wunsch Folgetag als verknüpfter Aufwärmtag. Bereits belegte Tage werden niemals automatisch überschrieben. Änderungen am Kochtag aktualisieren beziehungsweise entfernen den verknüpften Aufwärmtag; manuell unabhängige Einträge bleiben erhalten. Die Logik funktioniert auch am Wochen- und Jahreswechsel.

Vier Beispielgerichte dienen ausschließlich als Startdaten; Du kannst sie ändern oder löschen. Es werden keine Beispielwochen automatisch eingetragen.

## Nächste Phasen

v1.1.0 ist in der Praxis bestätigt. A11.5 dokumentiert die Abschlussmessung und den Wartungsplan; v1.1.8 ergänzt die durchsuchbare Gerichtsauswahl, v1.1.9 ersetzt die Inspiration durch noch offene Online-Rezepte. v1.2.0 ergänzt die automatische, dauerhaft zusammengefasste Kochstatistik (Schema 11). Weitere technische Migrationen nur bei Bedarf und nach Freigabe. Die persönlichen Daten gehören NICHT in das öffentliche GitHub-Repository. JSON-Sicherungsdateien nicht dort hochladen.

## Tests

`node --test tests/*.test.cjs` prüft Datenmodell, Planung, Einkauf, Import, Synchronisation und PWA. GitHub Actions führt zusätzlich die Chromium-Tests mit simulierten Anbietern aus.

## A02 · Technische Abnahme (v0.2.0)

- **Pages:** Repository → Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save. HTTPS aktivieren. Voraussichtliche Adresse: https://breilein.github.io/essen/
- **Android:** Seite in Chrome öffnen, im Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen. Auf „Daten & App“ prüfen, dass der Offline-Cache bereit ist.
- **Updates:** „Daten & App“ → „Auf Aktualisierung prüfen“. Neue Version erst über den eingeblendeten Aktualisieren-Knopf übernehmen (oder alle Fenster der App schließen und neu öffnen). Gespeicherte Nutzungsdaten werden bei einem App-Update nicht gelöscht. Beim nächsten Code-Update die Cache-Version in sw.js und die Versionsanzeige in index.html konsistent erhöhen.
- **Datensicherung:** Vor Gerätewechsel oder Löschen von Browserdaten JSON exportieren. Beim Import wird der bisherige Stand erst nach Validierung und ausdrücklicher Bestätigung ersetzt. Beschädigter vorhandener Speicher bleibt erhalten; Rohdaten können als Rettungsdatei exportiert werden. Bei erkanntem konkurrierendem Browserfenster ist Neuladen erforderlich; das ist noch keine geräteübergreifende Synchronisation.
- **Branch-Schutz:** Nach erfolgreich beobachtetem CI-Lauf unter Settings → Rules → Rulesets einen Branch-Ruleset für den Standardbranch (main) erstellen: Require a pull request before merging, 0 required approvals; Restrict deletions und Block force pushes. Erst danach optional den tatsächlich angezeigten erfolgreichen Statuscheck „Kalender, Daten, PWA und Browser“ verpflichtend machen. Kein signierter-Commit-Zwang und keine zweite Person nötig. PRs nicht automatisch mergen.
- **Automatische Tests:** `node --test tests/*.test.cjs` (Logik, Daten, PWA). GitHub Actions führt zusätzlich einen Chromium-Test aus, inkl. Offline-Neustart, Sicherung und App-Aktualisierung. Keine Bibliothek wird in der ausgelieferten App benötigt.
- **Manuelle Abnahme:** Auf beiden Smartphones die App installieren, mehrere Kochtage und einen Aufwärmtag über die Wochengrenze anlegen, App schließen und im Flugmodus erneut öffnen, testweise offline ändern, Internet wieder aktivieren, JSON exportieren und auf dem zweiten Gerät testweise nach seiner eigenen Sicherung importieren. Die App synchronisiert noch nicht automatisch.

## A03 · Gemeinsame Datenspeicherung erproben

[Machbarkeitsprüfung und Einrichtung](A03-SYNCHRONISATION.md) · [Isolierte Testseite](https://breilein.github.io/essen/a03-sync/) Der A03-Zwei-Konten-Test ist nach Nutzerbestätigung erfolgreich abgeschlossen; Google Sheets mit Picker-Dateifreigabe wurde gewählt. Die produktive Synchronisation ist in A05a implementiert und wurde vom Nutzer für A05b freigegeben. Kein echtes Google-Konto wird in CI verwendet.


## A04 · Gerichtesammlung und Rezeptdaten (v0.3.0)

[Rezeptdatenmodell, Migration und manuelle Abnahme](A04-REZEPTDATEN.md). Bestehende Sicherungen und lokale Daten der Schemaversion 1 werden beim Lesen auf Version 2 erweitert; geschrieben wird die neue Version erst bei der nächsten erfolgreichen Speicherung. Export vor Aktualisierung empfohlen. Die PWA bleibt lokal/offline nutzbar. A04 wurde praktisch abgenommen; A05a ersetzt die beiden Vorkoch-/Einfriermerkmale durch Favorit und zwei Bewertungen.

## A05a · Gemeinsame Nutzung (v0.4.0)

[Einrichtung, Datensicherheit und Praxistest](A05A-SYNCHRONISATION.md). Produktive, privat geteilte Google-Tabelle getrennt von A03, bewusste Erstzusammenführung, Offline-Warteschlange, Konfliktauflösung und zwei unabhängige Bewertungen. Schema 3 migriert v1/v2 beim Lesen; die lokale Datensicherung bleibt erhalten. Vor Update und erster Verbindung auf beiden Geräten sichern. Keine Produktionsdaten oder Schlüssel ins Repository. A05a wurde zusammengeführt und vom Nutzer für den nächsten Meilenstein freigegeben.

## A05b · Rezeptimport (v0.5.0)

[Rezeptimport: Bedienung, Datenformat und Abnahme](A05B-REZEPTIMPORT.md). Vorschläge aus ChatGPT werden im privaten Blatt `Rezepteingang` oder per Einfügen eines Rezeptpakets bereitgestellt; erst nach Vorschau und Bestätigung in die Sammlung übernommen. Quittungen verhindern Wiederholungen. Schema 4 migriert Version 1–3; aktualisiere beide Geräte, bevor Du Rezepte importierst.

### A05b-Korrektur · v0.5.1

[Anmeldekomfort und automatische Rezeptvorschläge](A05B-REZEPTIMPORT.md#komfort-update-v051). Einmal wie gewohnt verbinden; sofern Google das Konto bestätigen kann, merkt sich die App dessen E-Mail ausschließlich lokal. Beim nächsten Start genügt der direkte Verbindungsbutton; Google kann weiterhin eine Bestätigung verlangen. Keine neue Tabelle anlegen, bestehende Datei und Freigabe bleiben unverändert. Nach dem Abgleich wird der Rezepteingang automatisch auf offene Vorschläge geprüft. Die Übernahme bleibt bewusst zu bestätigen.


### A05b-Komfortkorrektur · v0.5.2

Vor der Übernahme sind Rezeptname, Mengen/Einheiten, Zutaten, Basisportionen, Zeiten, Kategorie, Quelle, Stichwörter und Zubereitung editierbar. Prüfhinweise aus dem Vorschlag werden nicht gespeichert. Sortierung alphabetisch (Standard), letzte Importe, Favoriten zuerst oder nur Favoriten. Offene aktuelle/zukünftige Tage sind hellrot; vergangene Tage hellgrau mit Status. Baguette ist ein eigener, nicht mit einem Kochtag verbundener Mahlzeitentyp. Einstellungen über das Zahnrad oben. Optionales privates JPEG-Kopfbild aus dem Blatt `App_Profil` der bereits verbundenen Tabelle, lokal für Offline-Nutzung zwischengespeichert; kein Bild, keine private Datei-ID und kein neuer Scope im Repo. Beide Geräte vor Verwendung der neuen Mahlzeit/Importquittungen auf v0.5.2 aktualisieren. [Details und Abnahme](A05B-REZEPTIMPORT.md#komfort-update-v052).


## A06 · Gemeinsame Wochen-Einkaufsliste (v0.6.0)

[Bedienung, Mengenregeln, Migration und Abnahme](A06-EINKAUFSLISTE.md). Unter **Einkauf** die gemeinsame gewählte Woche öffnen. Nur Kochtage skalieren die Zutaten; Vorräte durch Entfernen des Hakens abwählen, Zusatzartikel ergänzen, bearbeiten oder löschen, Liste als Klartext kopieren. Unbekannte Mengen bleiben offen; fehlende Zutaten und ungeplante Tage werden angezeigt. Vorratsmarkierungen sind wochen- und mengenbezogen, bei veränderter Menge erneut prüfen. Die bestehende Google-Datei und Offline-Warteschlange bleiben erhalten. Schema 5 migriert Schema 1–4 ohne Neuerstellung der Tabelle. Beide Geräte vor Verwendung der Einkaufsfunktionen aktualisieren. A06 v0.6.0 wurde praktisch abgenommen; ab A07 entfallen vergangene Kochtage aus der laufenden Einkaufsliste.


## A07 · Bring!-Übergabe und Einkauf ab heute (v0.7.0 / v0.7.1)

[Bedienung, offizielle Schnittstellen und Praxistest](A07-BRING.md). Zutaten zeigen die beitragenden Tage und gekürzten Rezeptnamen. Vergangene Kochtage zählen automatisch nicht mehr zur Einkaufsliste; Wochenplan und gespeicherte Vorratsmarkierungen bleiben erhalten. Zusatzartikel ohne Tagesbezug bleiben bis zum Ende ihrer Woche sichtbar. v0.7.0 wurde veröffentlicht; der Nutzer bestätigte den offiziellen statischen Rezeptimport, nicht jedoch System-Teilen von Text. v0.7.1 entfernt die nicht funktionierende Teilen-Option, ermöglicht direkte Anpassung von Einkaufsartikeln und ermöglicht den vom Nutzer praktisch bestätigten offiziellen Rezeptimport über eine separate, ausdrücklich per Link freigegebene temporäre Drive-HTML-Datei (kein neuer Scope, keine neue Tabelle, keine weitere Infrastruktur). Die gemeinsame Tabelle bleibt privat. Seit v0.9.3 direkte Übergabe der realen Einkaufsartikel ohne vorgeschalteten Gerätetest; Löschen nach Import und Bereinigung bei späterer Verbindung. Keine garantierte automatische Löschung bei geschlossener App; Bring! kann importierte Inhalte behalten. Datenmodell 6 migriert Schema 1–5. Beide Geräte vor Einkaufsänderungen aktualisieren; JSON-Sicherung empfohlen.


## A08 · Rezeptinspiration und Komfort (v0.8.0–v0.8.2)

[Auswahl, Quellen und Abnahme](A08-INSPIRATION.md). Unter **Gerichte → Inspiration** stehen 50 recherchierte, öffentlich zugängliche Rezeptverweise in sieben Gruppen zur Auswahl. Suche und Gruppen-/Quellenfilter funktionieren auch offline. Original öffnen, Link für den bestehenden GPT-Import kopieren oder als bearbeitbaren Verweis merken. Nur ausdrücklich gespeicherte Gerichte gelangen in die persönliche Sammlung und die bereits verbundene Google-Tabelle. Keine fremden Rezepttexte, Mengen oder Fotos im Repo; keine neue Tabelle oder Berechtigung und keine Schemamigration.


**Erweiterung v0.8.1:** v0.8.0 wurde praktisch abgenommen. Jetzt 80 Ideen in denselben sieben Gruppen: bestehende 50 Webseiten-Verweise plus 30 eigenständig formulierte GPT-Rezeptvorschläge für vier Portionen (ca. 15–30 Minuten, nicht praktisch gekocht/getestet). Über „Nur Rezepte mit Zutaten (30)“ filtern; vollständige Gerichte direkt im Editor prüfen, nach Wunsch anpassen und speichern, ohne Link oder externen Import. Für Webseiten-Verweise ist „Link für Import“ hervorgehoben, „Nur merken (ohne Zutaten)“ bleibt optional. Datenmodell 6 unverändert.


**Erweiterung v0.8.2:** Unter Einkauf zusätzliche Aktionsbuttons am Fuß, 121 alphabetisch durchsuchbare Lebensmittel/Getränke (keine Hygieneartikel), Icons und Warengruppen für Zutaten und Zusatzartikel, alphabetische und manuelle Sortierung. Die Reihenfolge ist geräte- und wochenbezogen lokal; Einkaufsmengen, Vorräte und Zusatzartikel werden weiterhin gemeinsam synchronisiert. Unter **Daten & App → Persönliche Namen** die zwei Vornamen einmalig in die vorhandene private Tabelle schreiben; auf dem zweiten Gerät abrufen. Rezeptstatus in Wochenplan/Gerichten, Inspirationen mit 80/30/50 Auswahl, optional beim Import einen vorhandenen Linkmerker mit Zutaten vervollständigen. Siehe [Komfort und Abnahme](A08-INSPIRATION.md#komfort-v082). Kein neuer Google-Scope, keine neue gemeinsame Datei, Datenmodell 6 unverändert.

## A09 · Wünsche und tatsächliches Kochen (v0.9.0)

In der Gerichtesammlung können beide Personen unabhängig Wünsche markieren und filtern; der gemeinsame Favorit und die zwei Bewertungen bleiben bestehen. Wochenplan → gespeicherten Kochtag öffnen → **Tatsächlich gekocht bestätigen**. Alternativ Historie → **+ Gekocht** für eine ungeplante Zubereitung. Ein Eintrag pro Datum, nur heute oder rückwirkend; Aufwärmen und verstrichene Pläne bestätigen nichts automatisch. Historie enthält Datum, Gericht, Portionen und optionale Notiz; Korrektur/Entfernung betrifft ausschließlich die Kochbestätigung. Gerichtestatistik enthält Häufigkeit und letztes tatsächliches Kochen. Bei Rezeptlöschung bleibt der historische Name erhalten. Keine neue Google-Datei, kein neuer Scope. Schema 7: vor dem Update auf beiden Geräten sichern und abgleichen, dann beide aktualisieren, erst anschließend A09-Funktionen verwenden. [Details und Abnahme](A09-HISTORIE.md).

### Komfortupdate v0.9.1

Zutaten und Zubereitung auf Tageskarten aufklappen, direkt zum Gerichteditor springen und zum Wochentag zurückkehren. Lesemodus mit Absätzen bzw. vorhandenen Schrittzahlen, mitwachsendes Eingabefeld und Rückfrage bei ungespeicherten Änderungen; Mahlzeiten- und Kategorie-Emojis. Unter Einkauf Kochtage gezielt auswählen (lokal je Gerät und Woche); offene ausgewählte Tage und fehlende Zutaten werden angezeigt. Gleichnamige Lebensmittel werden visuell und beim Export zusammengefasst, kompatible Einheiten addiert, inkompatible Einheiten getrennt ausgewiesen. Teilmengen einzeln bearbeiten/abwählen; Zusatzartikel bleiben separat editierbar, aber im Export zusammengefasst. Einstellungen: Update-Status und Aktionsbutton im Installationsfeld; Erklärung des Datenabgleichs. Schema 7 und private Google-Datei unverändert. [Details, Grenzen und Abnahme](A091-KOMFORT.md).

### Komfortupdate v0.9.2

Im Wochenplan werden ältere Tage beim Start und über Heute ausgeblendet. Über die KW-Pfeile sind auch die bisherigen Tage der laufenden Woche erreichbar. Datumskarten tragen die Mahlzeitenfarbe unabhängig von der KW (Kochen dunkelgrau, Aufwärmen dunkelorange, Auswärts grün, Baguette braun, kein Kochtag grau; offene Tage hellrot). Das kleine 📖✏️-Symbol öffnet direkt den Gerichte-Editor. Baguette-Kaufstatus und Restaurant-Reservierung sind exklusive, gemeinsam synchronisierte Optionen. Einkäufe zeigen den gewählten 3/5/7-Tage-Zeitraum einschließlich KW-Wechsel, heute nur vor 13:00; Baguette zum Kaufen wird berücksichtigt, Menge bleibt ohne Annahme offen. Rezeptlink → ChatGPT-Auftrag kopieren → ChatGPT selbst absenden → JSON-Vorschau importieren; keine API oder Sitzungskopplung. Schema 8: beide Geräte vor der Nutzung abgleichen, sichern und aktualisieren. [Details und Abnahme](A092-KOMFORT.md).

### Komfortkorrektur v0.9.3

Datumsfeld vollständig als Gerichte-Editor-Link (falls ein Gericht hinterlegt ist), größere Wochentagskürzel. ChatGPT-Codeblock und bekanntes kopiertes Markdown-/HTML-Leerzeichenformat werden vor der unveränderten Importvalidierung erkannt; Vorschau bleibt verpflichtend. Bring! übergibt die tatsächliche Liste direkt nach Zustimmung, ohne Beispieltest; alte offene Übergabedateien müssen weiterhin bereinigt werden. Datenmodell 8 unverändert. [Details und Abnahme](A093-KOMFORT.md).

### Komfortkorrektur v0.9.4

Restaurant-Reservierung als kompaktes Dropdown. Gültige JSON-Vorschläge werden nach der Vorschau automatisch ausgewählt, auch mit informativen Prüfhinweisen; fehlende Basisportionen, Dubletten oder belegte IDs bleiben gesondert prüfpflichtig. Der Fußbereich zeigt Auswahl, Prüfhinweise und konkrete Sperrgründe. Rezept-Editor bleibt zunächst zugeklappt. Der Klick auf Mit ChatGPT aufbereiten versucht zugleich, den vorbereiteten Prompt in die Zwischenablage zu schreiben; bei Ablehnung ist manuelles Kopieren möglich. Keine automatische ChatGPT-Übertragung oder Speicherung. Schema 8 unverändert. [Details](A094-KOMFORT.md).


## A10 · Intelligente Wochenvorschläge (v1.0.0)

Wochenplan → **💡 Wochenvorschläge**: aus der eigenen Sammlung mit Zutaten werden freie Tage ab heute anhand von Wünschen beider Personen, Favoriten, Bewertungen, tatsächlicher Kochhistorie, Zeit, Kategorien und Saison-Hinweisen vorgeschlagen. Zeitlimit und Restetage sind wählbar, Gründe aufklappbar, Alternativen und selektive Übernahme möglich. Bereits geplante oder als gekocht bestätigte Tage werden nie überschrieben. Kein KI-Dienst, kein neues Schema (8), keine neue Google-Datei; die Übernahme nutzt dieselbe lokale Speicherung und gemeinsame Konfliktlogik. Vor Update auf beiden Geräten abgleichen und sichern. Daten & App zeigt auch die bekannte Protokollauslastung. [Regeln, Grenzen, Quellen und Abnahme](A10-WOCHENVORSCHLAEGE.md). Abschließender Alltagstest und Gerätefreigabe nach Merge/Pages.

## v1.1.0 · Wochenplan, Einkauf und Rezeptkomfort
- Sieben rollierende Tage, bis zu zwei ausgewählte Tage, Vorschau/Bestätigung bei Ersatz, Schutz eingekaufter/gekochter Tage und verknüpfter Reste.
- Einkaufsstatus im Wochenplan (Datenmodell 9, alte Planungsereignisse unverändert). Gelb bedeutet gestartete/ausdrücklich markierte Übergabe, nicht bestätigten Bring!-Import.
- Ein Einstieg für neue Gerichte; Online-Inspiration startet direkt ChatGPT mit kopiertem Auftrag. Wenn ChatGPT die URL-Vorbelegung nicht akzeptiert, Auftrag einfügen. Google-Rezepteingang bleibt optional. [Details und Geräteabnahme](V110-KOMFORT.md).

## A11.1 · Performance-Basislinie

[Messverfahren, synthetische Belastungsdaten und Optimierungsplan](A111-PERFORMANCE.md). Version 1.1.3 bleibt unverändert: nur Test-/Dokumentationsänderungen, keine Löschung oder Änderung der Nutzungsdaten.
