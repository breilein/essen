# A05a – Gemeinsame Wochenplanung (v0.4.0)

> Versionshistorie. Die aktuellen Ergänzungen zu Einkauf, Planung, Abgleich und Sicherungen stehen in [v1.1.1](V111-WARTUNG.md).

Stand: 28.12.2026. A04 wurde vom Nutzer praktisch abgenommen. A05a implementiert die produktive Synchronisation; **echte Google-/Zwei-Geräte-Abnahme steht noch aus**. A05b (Rezeptimport aus Links/Fotos/PDF über ChatGPT) folgt erst nach Freigabe.

## 1. Vor dem Update und vor der Verbindung

Auf **beiden** Smartphones die vorhandene App öffnen → Daten & App → Sicherung exportieren. Dateien privat aufbewahren. Nach Merge und Pages-Veröffentlichung dieselbe App → Auf Aktualisierung prüfen → Aktualisierung übernehmen → Entwicklungsstand 0.4.0 kontrollieren. Die App bleibt ohne Google lokal nutzbar. Keine alte App v0.3 mehr zum Ändern dieses Datenstands verwenden.

Schema 3: Favorit (gemeinsam), Bewertung Person 1 / Person 2 je 1–10 oder nicht bewertet (null); Durchschnitt nur bei zwei Bewertungen. Vorkoch-/Einfriermerkmale werden auf ausdrücklichen Nutzerwunsch entfernt. Alle übrigen Rezeptdaten, IDs, Portionen sowie Kochtag-/Aufwärmtag-Verknüpfungen bleiben. V1/V2 werden beim validierten Lesen migriert und erst beim Speichern dauerhaft geschrieben. Der Schlüssel unser-wochenmenue-v1 bleibt. Alte Apps können v3-Sicherungen nicht lesen.

## 2. Bestehende Google-Einrichtung verwenden

Die A03-Cloud-Einrichtung ist bereits vorhanden. Nicht erneut API/Projekt/Client anlegen und keine Zahlungsdaten hinterlegen.

- Google Cloud Console → das bisherige Projekt „Unser Wochenmenü“. Bei Bedarf [OAuth-Client-ID](https://console.cloud.google.com/auth/clients), numerische Projektnummer sowie [eingeschränkten Browser-API-Key](https://console.cloud.google.com/apis/credentials) nachsehen.
- OAuth-Webclient: JS-Ursprung https://breilein.github.io; zwei private Testnutzer; ausschließlich Scope https://www.googleapis.com/auth/drive.file.
- APIs: Sheets, Drive, Picker. Key für Websites https://breilein.github.io/* und https://docs.google.com/* sowie Google Picker API und Google Drive API beschränkt.
- Es wird nur die Client-ID (endet auf .apps.googleusercontent.com), Projektnummer und eingeschränkter Browser-Key eingegeben, niemals ein Client-Secret, Passwort oder Token. Konfiguration bleibt lokal, OAuth-Token ausschließlich im Arbeitsspeicher. Wenn vorhanden, wird die bisherige A03-Client-ID lokal vorausgefüllt; der A03-Dateilink wird nie übernommen.

## 3. Person 1 (Pixel 10) – einmalig

1. [Produktive PWA](https://breilein.github.io/essen/) öffnen. Daten & App → Einrichtung & Google-Zugang. Person 1 wählen; Client-ID eintragen. Projektnummer und Key bei Bedarf für Picker ergänzen.
2. Mit Google verbinden → eigenes privates Konto wählen → begrenzten Dateizugriff erlauben. Die OAuth-App bleibt im Testmodus. Google kann ein erneutes Anmelden verlangen.
3. **Neue gemeinsame Tabelle** einmal auswählen und bestätigen. Die Datei heißt „Unser Wochenmenü – gemeinsam“, enthält ein markiertes Blatt Wochenmenue_Protokoll. Die A03-Testdatei bleibt unverändert. Bei Abbruch während der Dateierstellung zuerst im eigenen Google Drive prüfen, ob die neue Datei bereits vorhanden ist, statt mehrere Dateien zu erzeugen.
4. App zeigt lokale und gemeinsame Bestandszahlen sowie Unterschiede. Bei der erstmalig leeren Tabelle „Zusammenführen – bei Überschneidung gemeinsamen Stand behalten“ auswählen. Sicherung exportieren, Haken nach Prüfung setzen, Auswahl übernehmen & verbinden bestätigen. App sendet den lokalen Bestand als protokolliertes initiales Ereignis. Status muss nach Abgleich „Gemeinsamer Stand“ ohne ausstehende Änderungen anzeigen.
5. „Google-Tabelle / Freigabe öffnen“ → Teilen → ausschließlich das private Google-Konto Deiner Frau als **Bearbeiterin** hinzufügen. Allgemeiner Zugriff **Eingeschränkt** lassen. Den Tabellenlink privat an Deine Frau senden. Protokoll nicht per Hand bearbeiten, sortieren oder Zeilen löschen.

## 4. Person 2 (Pixel 9) – einmalig

1. Dieselbe PWA v0.4.0 öffnen. Daten & App → Einrichtung & Google-Zugang → Person 2 auswählen; dieselbe Client-ID eintragen. Mit dem eigenen privaten Google-Konto verbinden.
2. Gemeinsamen Tabellenlink eintragen → Tabelle prüfen. Wenn HTTP 403/404 erscheint, zunächst sicherstellen, dass die Datei in Google Tabellen selbst geöffnet werden kann. Dann in der PWA Projektnummer und eingeschränkten Browser-Key eintragen → Google-Dateiauswahl öffnen → **dieselbe** produktive Tabelle wählen. Nicht die A03-Testdatei.
3. Vorschau zur ersten Zusammenführung prüfen. Vorhandene lokale Daten sichern. Zusammenführen ergänzt unabhängige Gerichte/Planungstage. Falls gleicher Rezeptbezug oder gleiches Datum mit verschiedenen Inhalten vorliegt, wähle bewusst Vorrang für den gemeinsamen oder lokalen Stand. „Nur gemeinsamen Stand übernehmen“ ersetzt ausschließlich die lokalen Daten, nicht die Tabelle. Gleiche Namen bei verschiedenen IDs werden als mögliche Duplikate angezeigt, nicht automatisch gelöscht. Ungültige Kombinationen (z. B. gebrochener Aufwärmtag) werden blockiert; alternativ lokale Planung korrigieren oder nach Sicherung den gemeinsamen Stand übernehmen.
4. Auswahl bestätigen, Abgleich abwarten. Auf Person 1 „Jetzt abgleichen“. Beide sehen denselben Bestand. Es werden keine privaten Daten in GitHub erfasst.

## 5. Alltagsbetrieb und Konflikte

- Änderungen werden zunächst lokal gespeichert; bei verbundenem Konto erfolgt der Online-Abgleich kurz nach dem Speichern, bei Wiederverbindung, Rückkehr zur App und etwa alle 60 Sekunden während der aktiven Nutzung. Offene Bearbeitungsdialoge werden nicht durch Remote-Änderungen überschrieben. Abgleich wartet bis zum Schließen. „Jetzt abgleichen“ als Fallback.
- Der lokale Datenstand und die dateibezogene Warteschlange werden atomar in derselben lokalen Speicherung aktualisiert. Web Locks verhindert parallele Schreibvorgänge derselben App in unterstützten Browsern; veraltete Tabs müssen neu geladen werden. Ohne Web Locks bleibt die vorhandene Speicherstandsprüfung; parallele Tabs vermeiden.
- Token sind kurzlebig; nach Neustart/Tokenablauf muss der Nutzer erneut verbinden. Keine Synchronisation bei geschlossener App versprochen. Offline weiterhin bearbeiten, Änderungen bleiben vorgemerkt. Bei Netz-/Quotenfehler automatisch frühestens nach 90 Sekunden erneut versuchen.
- Ereignisse erhalten eindeutige IDs. Reihenfolge ist die Tabellenzeilenfolge, nicht die Smartphone-Uhr. Jede Transaktion enthält die betroffenen Schlüssel mit Basisrevision, vorher/nachher. Rezeptinhalt, Favorit und beide Bewertungsfelder sind separat; mehrere Planänderungen (z. B. Kochtag plus Aufwärmtag) sind eine Transaktion. Löschung mit abhängigen Plänen und konkurrierender Bewertung wird überprüft. Bei gleicher Basisrevision und paralleler Änderung bleibt der zuerst protokollierte gültige Stand sichtbar, die andere Variante geht in die Konfliktliste.
- Nur nach exakter Online-Bestätigung wird eine Vormerkung aus dem Ausgang entfernt. Antwortverlust führt zur Wiederverwendung derselben ID; gleiche IDs werden dedupliziert, widersprüchliche IDs blockieren. Der Client prüft den zuvor gelesenen Protokollpräfix per SHA-256, sodass nachträgliche Änderungen/Verkürzungen nicht unbemerkt akzeptiert werden.
- Unter Daten & App → Konflikte prüfen → Beide Varianten ansehen → Gemeinsamen Stand behalten oder Vorschlag übernehmen. Die bewusste Entscheidung wird selbst protokolliert und nochmals auf Revisionen/geplante Verknüpfungen geprüft. Falls Vorschlag fachlich nicht möglich: gemeinsamen Stand behalten und Einträge gezielt nachbearbeiten. Bei zwischenzeitlicher Änderung bleibt der Originalkonflikt offen. Unabhängige Bewertungen bleiben erhalten.
- Notfall-JSON bleibt. Export enthält bei verbundener App zusätzlich vorhandene Vormerkungen und bestätigte Konflikte unter syncRecovery zu Rettungszwecken, ohne OAuth-Token oder Google-Datei-ID. Ein normaler Import stellt den sichtbaren Datenstand lokal wieder her, nicht die alte Dateiverbindung oder Ereigniswarteschlange. Für einen Import bei bestehender Verbindung erst alle Änderungen & Konflikte abgleichen, sichern, unter Einrichtung „Nur lokal weiterarbeiten“ wählen und danach importieren. Erneute Verbindung verlangt wieder Vergleich und Bestätigung. Bei beschädigtem lokalen Speicher Rohdaten retten.
- Technische Begrenzung für diesen Haushalt: vollständiges Protokoll wird gelesen; geplante Wartung/Archivierung bei größerem Umfang, Grenzwert 12.000 Ereigniszeilen, max. 700 KB JSON pro Änderung (Großimporte später in sinnvolle Pakete), 1.000 lokale Vormerkungen; bei Speichermangel keine unvollständige Speicherung. Nicht als direkt bearbeitbare Excel-Rezeptsammlung verwenden. A05b erhält separaten Rezepteingang; produktives Ereignisprotokoll bleibt appverwaltet.

## 6. Praxistest zur Abnahme (nach CI, Merge und Pages)

| Test | Aktion | Erwartet |
|---|---|---|
| A | Beide v0.4.0, Bestände sichern, Person 1 erstellt und teilt, Person 2 wählt und führt bewusst zusammen | Beide Geräte behalten unabhängige vorhandene Gerichte; keine A03-Datei geändert |
| B | Person 1 legt Testgericht an, markiert ❤️ und bewertet 9; Person 2 bewertet 8 | Beide zeigen dasselbe Gericht; Ø 8,5 |
| C | Person 1 plant Gericht für Do/Fr; Person 2 plant einen unabhängigen Tag | Beide Änderungen, Aufwärmtag bleibt korrekt |
| D | Beide Flugmodus; dasselbe Gericht mit zwei verschiedenen Notizen bearbeiten; wieder online | Ein Konflikt sichtbar, bewusste Variante auswählen, auf beiden Geräten prüfen |
| E | Beide Flugmodus; unterschiedliche Bewertungen desselben Gerichts, App schließen und neu öffnen | Offline-Änderungen bleiben; erneut anmelden, beide Bewertungen konvergieren |
| F | Testgericht nicht mehr im Plan, dann löschen; App erneut verbinden | Löschung erscheint auf beiden Geräten |
| G | Abmelden / App neu starten; ggf. erneute Anmeldung, Datei bleibt gespeichert | Kein erneuter Picker bei unverändertem Dateizugriff nötig; offline weiter nutzbar |
| H | Sicherung exportieren, keine echten Daten durch Testimport ersetzen | Notfall-JSON vorhanden; keine Tokens oder privaten Dateien im Repository |

Automatische Prüfungen: Node-Tests für Migration, Favorit/Bewertungen, Ereignislogik/Revisionskonflikte, Erstzusammenführung, Offline-Persistenz, Antwortverlust, falsche Datei, Zugriff und Wiederholung; Chromium-Browserprüfung mit zwei isolierten simulierten Google-Konten inkl. Picker, Offline/Neustart und Konfliktwahl. CI ersetzt nicht den realen Praxistest. Erst nach Nutzerabnahme A05b.

Google-Dokumentation: [Sheets Append](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append), [Tokenmodell](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [Picker](https://developers.google.com/workspace/drive/picker/guides/web-picker), [Sheets API Limits](https://developers.google.com/workspace/sheets/api/limits).
