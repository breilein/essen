# A07 · Bring!-Übergabe und Einkauf ab heute

> Versionshistorie. Die aktuellen Ergänzungen zu Einkauf, Planung, Abgleich und Sicherungen stehen in [v1.1.1](V111-WARTUNG.md).

**Aktuell ab v0.9.3 (30.12.2026):** Der ursprünglich erforderliche Beispielimport pro Gerät entfällt auf ausdrücklichen Nutzerwunsch. Die bestehende Drive-Übergabe wurde zuvor im Projekt praktisch bestätigt. Die App übergibt direkt die ausgewählten Einkaufsartikel, mit unverändertem Datei- und Kontenschutz.

**Nachtrag 29.12.2026:** v0.7.1 (PR #10) ist zusammengeführt; der Nutzer bestätigte die Funktion und gab A08 frei.

App v0.7.1 · Datenmodell 6 · A07 v0.7.0 (PR #9) zusammengeführt und veröffentlicht. Nutzer-Praxistest: System-Teilen von Text an Bring! funktioniert nicht; der offizielle Import einer statischen Rezeptseite mit drei fiktiven Zutaten zeigte erfolgreich die Bring!-Importansicht. Die neue Drive-basierte Variante wurde vom Nutzer ausdrücklich freigegeben und muss separat live geprüft werden.

## Einkaufsliste und direkte Anpassungen

- Nur Kochtage ab heute in der gewählten Kalenderwoche zählen. Aufwärmtage zählen nicht erneut. Vergangene Tage verschwinden automatisch, auch bei App-Rückkehr oder Tageswechsel. Bereits gespeicherte Wochenpläne, Rezepte und Vorratsmarkierungen werden nicht gelöscht.
- Jede Rezeptzutat nennt Wochentage/Datum und kurze Rezeptnamen. Zusatzartikel ohne Tagesbezug bleiben bis zum Wochenende sichtbar.
- Neben jeder berechneten Zutat **✎** antippen. Artikelname direkt ändern (z. B. Sahne → Cremefine), optional die automatische Menge abwählen und Menge/Einheit eingeben. Namensänderungen allein folgen der verbleibenden Rezeptmenge; manuelle Mengen werden nur bei gleicher ursprünglicher Mengensignatur verwendet. Bei geänderten Mengen zeigt die App die neu berechnete Menge mit Prüfhinweis; vor einer Bring!-Übergabe erneut entscheiden. **Original wiederherstellen** entfernt die Anpassung. Die Rezeptdaten und andere Wochen bleiben unverändert. Eine ersetzte Zutat wird nicht stillschweigend mit anderen berechneten Artikeln verschmolzen.
- Anpassungen werden wie Zusatzartikel/Vorrat offline vorgemerkt und in derselben Tabelle synchronisiert. Schema 6 ergänzt den wochen-/zutatenbezogenen Protokollslot `o:`; konkurrierende unterschiedliche Änderungen am selben Artikel sind Konflikte. Alte Vorratsmarkierungen bleiben bei Schema-5-Migration erhalten; Änderungen am Artikel oder der Menge erfordern erneute Prüfung. Keine neue Tabelle. Alte App-Versionen kennen Schema 6 nicht. Auf beiden Geräten vorher JSON-Sicherung erstellen, danach beide aktualisieren.

## Offizielle Bring!-Übergabe

Bring! bestätigt im [Hilfecenter](https://www.getbring.com/help-center-main-categories/weitere-gerate), dass es keine öffentliche Einkaufslisten-API gibt. Der [offizielle Rezept-Import](https://sites.google.com/getbring.com/bring-import-dev-guide/web-to-app-integration) erwartet eine abrufbare Rezept-URL. Der [statische Test](https://breilein.github.io/essen/a07-bring/) war auf Android erfolgreich; reine Textübergabe wurde vom Nutzer verworfen. Die statische Testseite verbleibt als Referenz, nicht als aktiver Einkaufsbutton.

Für dynamisch berechnete Einkaufsartikel verwendet v0.7.1 eine eigene, kleine HTML-Datei (Schema.org Recipe, 1 Portion), die im bestehenden Google Drive erzeugt und ausschließlich per Link freigegeben wird. Es werden nur aktuell benötigte Namen, Mengen und Einheiten übertragen, inklusive Anpassungen/Zusatzartikeln, keine Rezeptnamen, Tage, Wochenplanung, Konten, Tabellen-IDs, Fotos oder OAuth-Daten. Keine Datei im Repo, kein zusätzlicher Server, kein neuer Scope. Der offizielle Downloadlink (`webContentLink`, ggf. Ressourcenschlüssel) wird an den dokumentierten Bring!-Deeplink übergeben. Google dokumentiert [Downloadlinks für Binärdateien](https://developers.google.com/workspace/drive/api/guides/manage-downloads) und [Ressourcenschlüssel](https://developers.google.com/workspace/drive/api/guides/resource-keys?hl=de). Der Drive-Download wurde nach A07 praktisch bestätigt. Ob Bring! auch künftig jede einzelne Mengen-/Einheitenkombination richtig interpretiert, muss in der Importvorschau kontrolliert werden.

### Bedienung nach Update

1. **Einkauf → An Bring! übergeben**. Gegebenenfalls mit dem bestehenden Google-Konto verbinden. Die App verlangt ein bestätigtes Konto, damit sie nur selbst erzeugte Dateien dieses Kontos bereinigt.
2. Bedarf inkl. Vorrat/Anpassung kontrollieren, **Einkaufsliste für Bring! bereitstellen** wählen und die Linkfreigabe bestätigen. Danach **Bring!-Rezeptimport öffnen**, Ziel-Liste auswählen und die Zutaten in Bring! prüfen/hinzufügen. Unbekannte Mengen bleiben lokal kenntlich; Bring! kann Angaben oder gleiche Namen anders interpretieren. Doppelte Übergaben nicht ungeprüft wiederholen.
3. Zurück zum Wochenmenü **Übergabedatei löschen / Import beenden** antippen. Die Datei wird endgültig gelöscht, nicht die Tabelle. Der vorhandene Klartext-Kopierexport bleibt als unabhängige Offline-Funktion erhalten. Keine direkte Synchronisation und kein Rückabgleich von Bring!-Haken.

### Freigabe und Bereinigung

Vor der Erstellung wird eine eindeutige temporäre Datei-ID mit zufälliger Kennzeichnung lokal gespeichert. Das Konto, Dateityp, Name, App-Marker und Eigentümerschaft werden vor Freigabe/Löschung geprüft; der ID der gemeinsamen Tabelle ist jede Veränderung in diesem Pfad verboten. Die Freigabe ist nur lesend via `anyone` / `allowFileDiscovery:false`. **Personen, die den Link besitzen, können ihn bis zum Löschen aufrufen.** Keine Zugangsdaten in der Datei, kein automatisches Veröffentlichungsarchiv; Bring! kann bereits importierte Daten/Links speichern. Eine neue Übergabe blockiert, solange eine alte Datei nicht bereinigt ist. Bei fehlerhafter/unklarer Antwort wird sofort versucht, die separate Datei zu löschen; falls das nicht gelingt, bleibt die lokale Vormerkung für das richtige Konto erhalten. Nach 15 Minuten versucht die laufende App bei Verbindung erneut zu löschen; bei geschlossener App, fehlender Verbindung/Anmeldung oder verlorenem Browserspeicher ist keine zeitlich garantierte Löschung möglich. Sichtbarer Bereinigungshinweis mit eindeutigem Dateinamen und manueller Drive-Alternative; erst nach Überprüfung manuell als bereinigt bestätigen. Bei verlorenem Browserspeicher die Dateien `Wochenmenue-Bring-*.html` in Drive kontrollieren. Keine Produktivdaten in GitHub.

## Qualitätssicherung

Node: Schema-5-Migration, Name/Menge/Einheit/Original-Wiederherstellung, Mengenprüfung, Vorratsbezug, Sync-Konflikte, HTML-Escaping und minimierte Daten, sichere URL, unmittelbarer echter Export auf neuem Gerät und Bereinigung alter Test-Vormerkungen, dauerhafte Bereinigungsreferenz, Antwortverlust, falsches Konto, Schutz der gemeinsamen Datei. Chromium: Mobilansicht, Offline-/Update-/Kopierfallback, gemeinsame Anpassung zweier simulierter Google-Konten, echte Übergabe mit simulierter Drive-API, Abbruch, Löschung und simulierte Bring!-Zielseite. Reale Android-/Drive-/Bring!-Erprobung bleibt erforderlich. Die bisherigen geschützten Branch-Regeln und die CI-Prüfung bleiben unverändert.
