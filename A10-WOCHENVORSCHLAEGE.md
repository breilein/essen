# A10 · Intelligente Wochenvorschläge – v1.0.0

> Versionshistorie. Die aktuellen Ergänzungen zu Einkauf, Planung, Abgleich und Sicherungen stehen in [v1.1.1](V111-WARTUNG.md).

## Bedienung

Im Wochenplan die gewünschte Kalenderwoche öffnen und auf **💡 Wochenvorschläge** tippen. Vergangene Tage, alle bereits geplanten Mahlzeitentypen sowie Tage mit einer tatsächlichen Kochbestätigung sind geschützt – auch dann, wenn die bestätigte Mahlzeit keinen Planeintrag hat. Die Vorschau zeigt nur Gerichte aus der eigenen Sammlung mit Zutaten. Linkmerker ohne Zutaten werden nicht eingeplant; unbekannte Mengen oder fehlende Zubereitung werden in den Begründungen angezeigt. Inspirationen gelangen ausschließlich wie bisher durch ausdrückliche Übernahme in die Sammlung.

- Optional Gesamtzeit auf 30, 45, 60 oder 90 Minuten begrenzen. Ohne Limit sind auch Gerichte mit unbekannter Zeit möglich; bei gesetztem Limit werden sie ausgeschlossen. Die aktive Zeit wird unabhängig als zusätzlicher Hinweis berücksichtigt.
- Aufwärmtage sind standardmäßig aktiviert: nur zwei aufeinanderfolgende freie Tage innerhalb der gewählten KW werden zusammen als vier Portionen vorgeschlagen. An Einzeltagen zwei Portionen. Salate und Stichwörter „Nur frisch“, „Nicht aufwärmen“ oder „Keine Reste“ verhindern die automatische Paarbildung. Keine Aussage über die tatsächliche Eignung oder sichere Lagerdauer; Vorschlag prüfen. Manuell darf wie bisher ein Kochtag über die KW-Grenze mit Aufwärmtag verbunden werden.
- **Andere Vorschläge** wechselt zwischen den bis zu drei am besten bewerteten Kandidaten je Kochtag; eine neue Berechnung setzt die Auswahl zurück. Keine zufällige KI-Ausgabe. Bei wenigen Rezepten können Varianten identisch sein; nicht genügend unterschiedliche Gerichte lassen Tage ausdrücklich offen.
- Jede Koch-/Restekombination ist eine zusammengehörige, vorausgewählte Option. Haken entfernen, um die jeweilige Gruppe nicht einzuplanen. Aufklappen von „Warum dieses Gericht?“ zeigt die Gründe. Schließen verwirft den Entwurf vollständig; **Ausgewählte einplanen** speichert nur die gewählten Gruppen. Keine automatische Kochbestätigung. Danach sind alle Einträge über die bisherigen Tageskarten einzeln editierbar, Einkaufsbedarf folgt automatisch.
- Auswahlparameter und Entwurf werden nicht gespeichert oder synchronisiert; es werden nur bestätigte Planeinträge gespeichert. Die bestehende Sperre bei verändertem Datenstand, lokalem Speicherkonflikt und die gemeinsame Konfliktauflösung bleiben bestehen. Die Anwendung funktioniert offline.

## Auswahlregeln

Die Punktwerte sind bewusst einfach, transparent und keine statistische Vorhersage. Sie können später nach dem Alltagstest angepasst werden. Die Vorschau ist deterministisch; gleiche Daten, Woche und Einstellungen liefern dieselben Vorschläge. Der erste Vorschlag ist der höchste Rang; alternative Modi wählen den zweit-/drittplatzierten Kandidaten (Modulo der verfügbaren maximal drei).

| Merkmal | Gewicht |
|---|---|
| Wunsch A/B | +9 je Person |
| Herz-Favorit | +5 |
| Bewertung A bzw. B | je (Bewertung − 5,5) × 1,5; bei ≤3 zusätzlich −10; fehlend neutral |
| Letzte tatsächliche Kochbestätigung (Tage bis vorgeschlagenem Termin) | noch nicht bestätigt +4; <7 −14; 7–13 neutral; 14–27 +5; ab 28 +9 |
| Gesamtzeit | ≤30 Min. +3; ≤45 +1; über 90 −3; unbekannt −2 |
| Aktive Zeit | ≤20 Min. +2; über 45 −2; sonst neutral |
| Kategorie | gleiche Kategorie in nahen Plänen/Vorschlägen −5 je Eintrag, max. −14; andere Kategorie +3 |
| Bereits in naher Planung | −16; derselbe normalisierte Name innerhalb der aktuellen KW bei zukünftiger Planung, bestätigtem Kochen oder Vorschlägen ausgeschlossen |
| Saison | explizites Saison-Stichwort passend +5, unpassend −4; erkannte saisonale Zutaten +4 oder −3, teilweise passend/keine Information neutral |
| Offene Mengen | −2 |
| Möglicher Restetag | +3 |

Nur bestätigtes Kochen ist Kochhistorie; frühere bloße Planung liefert keine bestätigte Zubereitung. Nahe Planung bezieht sich auf den aktuellen Tag oder später und bis sieben Tage um die Zielwoche. Andere Kategorien sind ein Näherungswert für Vielfalt, kein Ernährungsprofil. Bewertungen und Wünsche bleiben freiwillig und werden bei Übernahme weder geändert noch zurückgesetzt. Namen werden für das Vermeiden sehr offensichtlicher Dubletten normalisiert, aber nicht semantisch verschmolzen. Keine externe KI, keine automatische Rezeptbeschaffung, kein Erfassen von Allergien/Nährwerten.

### Saison

Die vorhandenen Rezept-Stichwörter Frühling/Frühjahr, Sommer, Herbst, Winter und Ganzjährig haben Vorrang. Jahreszeiten werden monatsweise (März–Mai, Juni–August, September–November, Dezember–Februar) ausgewertet. Für wenige gut erkennbare Zutaten ohne solche Stichwörter nutzt die App einen bewusst kleinen Orientierungs-Kalender für Deutschland: Spargel April–Juni, Kürbis August–Oktober, Grün- und Rosenkohl Oktober–März, Zucchini Juni–Oktober, Rhabarber April–Juni. Tiefkühl-, Konserven- und getrocknete Varianten werden anhand von eindeutigen Namenshinweisen nicht gewertet. Keine Vollständigkeit oder tatsächliche Verfügbarkeit behauptet; Lagerware, Herkunft, Sorte und Witterung können abweichen. Unbekannte Zutaten erhalten keinen Saisonabzug.

Quellen für die grobe Monatsnäherung (Bundeszentrum für Ernährung):
- [Spargel](https://www.bzfe.de/kueche-und-alltag/vom-acker-bis-zum-teller/spargel/spargel-vom-einkauf-in-die-kueche)
- [Kürbis](https://www.bzfe.de/kueche-und-alltag/kochen/how-to-obst-und-gemuese/how-to-kuerbis)
- [Grünkohl](https://www.bzfe.de/presse/pressemeldungen-archiv-2024-und-frueher/saison-fuer-gruenkohl)
- [Rosenkohl](https://www.bzfe.de/kueche-und-alltag/kochen/how-to-obst-und-gemuese/how-to-rosenkohl)
- [Zucchini](https://www.bzfe.de/presse/pressemeldungen-archiv-2024-und-frueher/zucchini-das-chamaeleon-in-der-kueche)
- [Rhabarber](https://www.bzfe.de/kueche-und-alltag/kochen/how-to-obst-und-gemuese/how-to-rhabarber)

## Daten, Offline und gemeinsame Nutzung

Schema 8, lokaler Speicherschlüssel, private Google-Datei, OAuth-Scope und append-only-Protokoll bleiben unverändert. Kein neuer Speicher, keine neue Berechtigung. Vorschau ohne Schreibvorgang. Nach Auswahl wird der gesamte Satz von bis zu sieben Plan-Slots atomar validiert und als ein gewöhnliches Änderungsereignis gespeichert; bei konkurrierender Änderung eines betroffenen Tags greift die vorhandene bewusste Konfliktauflösung für dieses Ereignis. Unabhängige Änderungen können zusammengeführt werden. Kochen und Restetag werden nicht getrennt übernommen. Der Einkauf verwendet die bisherige Portionsskalierung und zählt den Restetag nicht erneut.

Daten & App → Gemeinsame Daten zeigt die letzte bekannte Zahl der Protokollzeilen einschließlich lokal ausstehender Ereignisse. Ab 80 % des bestehenden technischen Limits von 12.000 Einträgen wird frühzeitig auf Sicherung und abgestimmte Wartung hingewiesen; die Zahl ist kein Live-Zähler bei getrenntem Gerät. Keine automatische Komprimierung, kein Löschen oder Umschreiben von Protokollzeilen. Falls das Limit näher rückt, gesonderte Wartungsstrategie vor dem Erreichen abstimmen, nicht selbst Zeilen löschen. Browser-Speicher- und Ereignisgrößenlimits bleiben ebenfalls bestehen.

## Abnahme vor Abschluss

1. Vor Merge auf beiden Geräten abgleichen und JSON exportieren. Nach grünem CI selbst mergen, Pages-Veröffentlichung prüfen und auf beiden Geräten in Daten & App auf v1.0.0 aktualisieren.
2. Aktuelle und nächste KW mit bestehenden Auswärts-, Baguette- und Kochtagen testen. Vorschläge prüfen, Zeitlimit und Restetage ändern, Alternative wählen, einzelne Gruppen abwählen. Vorschau abbrechen: keine Änderung. Auswahl übernehmen: nur freie Tage verändert, keine Kochbestätigung.
3. Favoriten, unterschiedliche Wünsche/Bewertungen, tatsächliche Kochbestätigungen, saisonale Stichwörter und fehlende Zutaten ausprobieren. Unbekannte Gesamtzeiten werden bei Zeitlimit nicht geraten; lange nicht bestätigte Gerichte können positiv eingehen. Bei zu kleiner Sammlung bleiben Tage offen.
4. Übernahme offline auf einem Gerät, anschließend neu starten und abgleichen. Auf dem anderen Gerät die neue Planung, Einkaufsbedarf und Restetage prüfen. Bei parallelem Planen die gegebenenfalls angezeigte Konfliktwahl prüfen. Keine echten Produktivdaten in automatisierten Tests.
5. Gesamtabnahme: bestehende Import-, Einkauf-/Bring!-, Profil-, Sicherungs-/Wiederherstellungs- und Update-Workflows auf beiden Geräten praktisch prüfen. Ein abgeschlossener CI-Lauf belegt nur die technischen Simulationen; echte Google-/Bring!-Verbindungen und mehrwöchige Alltagstauglichkeit müssen von Euch freigegeben werden.
