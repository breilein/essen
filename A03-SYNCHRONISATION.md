# A03 – Gemeinsamer Datenspeicher: Machbarkeitstest

Stand: 28.12.2026. A02 wurde auf dem Pixel 10 erfolgreich abgenommen. A03 ist bewusst getrennt von der produktiven PWA. Es werden ausschließlich fiktive Testwerte benutzt. Keine Migration und keine Änderung der bisherigen Wochenpläne.

## 0. Ergebnis und Entscheidung (28.12.2026)

Der Nutzer hat den praktischen Zwei-Geräte-Test mit Pixel 10 und Pixel 9 (zwei private Google-Konten) erfolgreich bestätigt. Der direkte Dateizugriff des zweiten Kontos meldete zunächst HTTP 403 bzw. 404, obwohl die Datei in Google Tabellen selbst zugänglich war. Der eingeschränkte OAuth-Scope blieb unverändert. Nach zusätzlicher Aktivierung des Google Picker, einem eingeschränkten Browser-API-Key und Auswahl derselben freigegebenen Tabelle konnte B Testdaten schreiben, die A anschließend abrief. Damit ist Google Drive / Sheets als gemeinsamer Speicher für A05 ausgewählt.

A03 ist als Machbarkeitsprüfung abgenommen. Parallele Konflikte und Offline-Wiederholungen sind automatisiert mit simuliertem Anbieter geprüft; separate reale Konflikt-/Offline-Abnahmen und Anmeldekomfort wurden nicht ausdrücklich bestätigt und bleiben Aufgaben für A05. Keine echten Kennungen, Dateilinks oder Schlüssel im Repo. Die A03-Datei bleibt eine separate Testdatei, nicht der spätere produktive Speicher.

## 1. Vergleich und Empfehlung (ursprünglicher Prüfrahmen)

| Verfahren | Pluspunkte | Einschränkung |
|---|---|---|
| Google Sheets im bereits genutzten Drive (bevorzugter Test) | Eine für beide direkt teilbare Datei, REST-API ohne zusätzliche Gebühren, Browserzugriff mit enger Dateiberechtigung, sichtbares Änderungsprotokoll | Einmalig Google-Cloud-Projekt / OAuth einrichten; kurzer Zugriffstoken, erneute interaktive Anmeldung nach Ablauf oder Neustart möglich; echte gemeinsame Nutzung noch prüfen |
| Ein einzelnes JSON-Dokument in Drive | Bekannte Sicherungsstruktur | Gleichzeitiges Ersetzen des ganzen Dokuments kann Änderungen verlieren; sichere Konfliktbehandlung zusätzlich nötig; gleiche OAuth-Anforderungen |
| Firebase Cloud Firestore (Spark) | Kostenloses Kontingent für kleinen Haushalt, Echtzeit-Abgleich und SDK, Authentifizierung und Offline-Datenhaltung dafür konzipiert | Separates Cloud-Projekt mit Datenbank und präzisen Sicherheitsregeln; laufende Quoten/Dienstabhängigkeit prüfen; zunächst nicht ausgewählt |
| GitHub als Nutzungsdatenspeicher | Repository vorhanden | Öffentlich, dauerhafte Versionshistorie, sichere Schreibberechtigungen auf Smartphones schwierig; nicht empfohlen |
| Lokaler JSON-Austausch | Kostenlos, unabhängig, schon nutzbar | Manueller Austausch, keine automatische gemeinsame Planung; bleibt Rückfalllösung |

Empfehlung: Google Sheets als ersten realen Test erproben, ohne die Produktiv-App umzubauen. Wenn erneutes Anmelden im Alltag zu häufig nötig ist oder der dateibezogene Zugriff für zwei Google-Konten unpraktisch bleibt, Firebase Spark als Alternative prüfen. Keine kostenpflichtigen Dienste oder Abrechnungsfreigaben ohne Zustimmung.

Die Testtabelle enthält ein append-only Änderungsprotokoll (eine Zeile pro Änderungsereignis, eindeutige ID, Gerät, Datum, Testtag, vorherige Ereignis-ID, Wert). Senden mit Google Sheets values.append, RAW und INSERT_ROWS. Nach dem Senden wird erneut gelesen; der lokale Ausgang wird erst bei eindeutig bestätigter ID gelöscht. Eine wiederholte Übertragung derselben ID wird in der Auswertung dedupliziert. Änderungen an unterschiedlichen Tagen können bestehen bleiben; zwei Änderungen desselben Basisstands werden als Konflikt sichtbar. Die erste Online-Zeile bleibt im Test der aktuelle Stand, die zweite bleibt als Konflikt erhalten. Das ist zunächst ein Nachweis, kein abgeschlossenes Konfliktauflösungs- oder Produktionssystem. Eine tatsächliche konkurrierende Übertragung an Google muss im Live-Test bestätigt werden.

Quellen: [Google Sheets API Limits und Kosten](https://developers.google.com/workspace/sheets/api/limits), [Append API](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append), [Google Sheets Scope drive.file](https://developers.google.com/workspace/sheets/api/scopes), [Google Identity Services Tokenmodell](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [Firebase Firestore kostenloses Kontingent](https://firebase.google.com/docs/firestore/pricing).

## 2. Einmalige Einrichtung im privaten Google-Konto

Vorzugsweise am PC im Browser. Alle Schritte erst nach Bereitstellung des Test-Pull-Requests erforderlich. Keine Zahlungsdaten oder kostenpflichtigen Cloud-Produkte einrichten.

1. [Google Cloud Console](https://console.cloud.google.com/) öffnen und ein neues Projekt z. B. „Unser Wochenmenü“ erstellen. Das richtige private Google-Konto und danach immer dieses Projekt auswählen.
2. Unter APIs & Services → Library die **Google Sheets API** aktivieren. Auch die Google Drive API aktivieren, damit die dateibezogene Autorisierung bei Bedarf verwendet werden kann. Die Sheets REST API ist laut Google ohne zusätzliche API-Gebühren nutzbar.
3. [Google Auth Platform](https://console.cloud.google.com/auth/overview) öffnen. Bei der Ersteinrichtung Branding/App-Name „Unser Wochenmenü“, Support- und Kontaktadresse festlegen.
4. Unter Audience **External** wählen (private Gmail-Konten), **Testing** beibehalten, unter Test users die beiden tatsächlichen privaten Google-Konten hinzufügen. Unter Data Access ausschließlich `https://www.googleapis.com/auth/drive.file` für die Anwendung hinzufügen. Nicht pauschal gesamten Drive, alle Tabellen oder Gmail freigeben. Google kann auf den Teststatus hinweisen; keine Anwendung veröffentlichen.
5. Unter Clients → Create client → **Web application**, Name „Wochenmenü A03“, Authorized JavaScript origins: **`https://breilein.github.io`** (kein Pfad, kein Schrägstrich am Ende). Keine Redirect URI für das verwendete Popup-Tokenmodell nötig. Client-ID kopieren (endet auf .apps.googleusercontent.com). Niemals Client-Secret/Passwörter eingeben oder weitergeben.
6. Testseite in Chrome aufrufen: https://breilein.github.io/essen/a03-sync/ — auf beiden Geräten die gleiche OAuth-Client-ID eintragen. Das ist eine öffentliche Anwendungskennung, kein Geheimnis. Die Seite speichert sie lokal; echte Zugriffstoken nur im Arbeitsspeicher. Pro Anwender mit dem eigenen Google-Konto verbinden. Zugriffs-/Berechtigungsdialog genau prüfen.

Google-Anleitung: [OAuth-Zugangsdaten erstellen](https://developers.google.com/workspace/guides/create-credentials), [OAuth-Teststatus](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview).

## 3. Gemeinsame Testtabelle und Praxistest

- Nur Gerät A klickt nach der Google-Verbindung auf „Neue A03-Testtabelle erstellen“. Der neue Tab heißt A03_Testdaten. Nur neue oder bereits als A03-Testtabelle markierte Dateien werden beschrieben.
- Auf A „Google Tabelle / Freigabe öffnen“ und im Google-Tabellen-Dialog die private Gmail-Adresse von Gerät B als **Bearbeiter** hinzufügen. Freigabe für „Alle mit dem Link“ nicht aktivieren. Den Tabellenlink privat an B weitergeben.
- B verbindet sich mit eigenem zugelassenen Google-Konto, fügt denselben Link ein und klickt „Testtabelle öffnen“. Wenn das nicht funktioniert, zuerst prüfen, ob B die Tabelle in Google Tabellen selbst bearbeiten kann. Anschließend den Picker-Fallback (Abschnitt 4) ausprobieren. Per-Datei-Berechtigung für geteilte, von der gleichen App erstellte Dateien muss in der Praxis geprüft werden.

| Test | Aktion | Erwartung |
|---|---|---|
| 1 | A und B öffnen dieselbe Testtabelle. A merkt Montag / Testgericht 1 vor und sendet. B ruft Online-Stand ab. | B zeigt die Änderung von A. |
| 2 | B merkt Donnerstag / Testgericht 2 vor und sendet. A ruft Online-Stand ab. | A zeigt beide Werte. |
| 3 | Beide rufen zuerst den aktuellen Stand ab. Dann beide auf Montag unterschiedliche Werte vormerken, ohne erneut abzurufen. A sendet, B sendet anschließend. A ruft ab. | Ein Konflikt wird auf beiden Geräten sichtbar; keine Änderung verschwindet aus dem Protokoll. |
| 4 | B lässt die Testseite geöffnet, Flugmodus an, Donnerstag / Testgericht 3 vormerken. Flugmodus aus, wieder verbinden falls nötig, senden. A ruft ab. | Vormerkung bleibt offline erhalten, wird nach Verbindung bestätigt. |
| 5 | Testseite schließen, später neu öffnen, mit Google verbinden, gespeicherten Tabellenlink öffnen. | Bisherige Online-Testwerte erscheinen; beurteilen, wie störend die erneute Google-Verbindung ist. |
| 6 | Optional beide unabhängig auf verschiedenen Tagen vormerken, dann möglichst gleichzeitig senden. | Beide unabhängigen Änderungen bleiben vorhanden. |

Bewusst manuelle Abruf-/Sendeschaltflächen im A03-Test, keine produktive Hintergrundsynchronisation und kein Offline-Neustart der separaten Testseite. Die produktive PWA bleibt offline nutzbar. Die Gerätebezeichnungen A und B sind Testlabels, keine sicherheitsrelevanten Nutzeridentitäten. Zugriffsrechte entstehen aus Google-Freigaben.

Echte Geräte- und Dateifreigabetests sind erst nach eigener Google-Konfiguration möglich. Die automatisierten Tests nutzen eine simulierte API und belegen keine echte OAuth-Verbindung.

## 4. Optionaler Picker-Fallback (nur wenn direkter gemeinsamer Zugriff scheitert)

1. Im selben Google-Cloud-Projekt unter API-Bibliothek zusätzlich **Google Picker API** aktivieren.
2. Unter APIs & Services → Credentials einen API-Key erstellen. **Application restrictions: Websites**, erlaubte Referrer `https://breilein.github.io/*` und `https://docs.google.com/*` (Picker wird von Google eingebettet). **API restrictions: Restrict key → Google Picker API und Google Drive API**. Keine unbeschränkten Keys. Die Projektnummer (nicht Projekt-ID) aus den Projektinformationen kopieren.
3. Auf B im Test den Abschnitt „Dateiauswahl als Alternative“ öffnen, Projektnummer und eingeschränkten Browser-Key eintragen, mit Google verbinden und die freigegebene A03-Testtabelle im Picker auswählen. Der Picker soll den Dateizugriff gezielt autorisieren.
4. In der Testseite niemals OAuth-Client-Secret, Service-Account-Schlüssel oder Zugangstoken eintragen; Picker-Key wird nicht dauerhaft gespeichert. Sollte es auch über Picker scheitern, keine breiteren Zugriffsumfänge freigeben – dann weitere Alternative bewerten.

[Google Picker Web-Integration](https://developers.google.com/workspace/drive/picker/guides/web-picker), [API-Key beschränken](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys).

## 5. Freigabekriterien für den ursprünglichen Test und weiterführende A05-Abnahme

- Beide Konten können dieselbe zugriffsgeschützte Testdatei lesen und schreiben.
- Wiederholte Sendungen, parallele Vorschläge und Offline-Vormerkungen führen nicht zu stillschweigendem Datenverlust.
- Der Anmeldeaufwand ist alltagstauglich; kurze OAuth-Zugriffstoken müssen nach Ablauf durch eine Nutzeraktion erneuert werden. Die PWA-Testseite speichert keine Refresh-Tokens und verwendet keinen Backend-Dienst.
- Die Protokolllogik wurde automatisiert geprüft; echte Google-API-Aufrufe und Kontenfreigaben müssen noch manuell bestätigt werden.
- A04 (Rezeptschema) folgt nach der oben dokumentierten Entscheidung. A05 übernimmt die produktive Integration einschließlich Abgleich, Konfliktauflösung und Sicherung.
