# A07 · Bring!-Übergabe und Einkauf ab heute

App v0.7.0 · unverändertes Datenmodell 5 · A06 v0.6.0 (PR #8) abgenommen mit ergänzenden Nutzerwünschen.

## Einkaufsliste

- Die berechnete Liste enthält ausschließlich Kochtage ab heute in der gewählten Kalenderwoche, inklusive heute; Aufwärmtage zählen weiterhin nicht erneut. Vergangene Tage verschwinden automatisch, auch bei App-Rückkehr oder Tageswechsel. Bereits gespeicherte Wochenpläne, Rezepte und Vorratsmarkierungen werden nicht gelöscht oder geändert; es entstehen keine automatischen Schreibereignisse.
- Jede Rezeptzutat nennt die beitragenden Wochentage mit Datum und kurzen Rezeptnamen. Bei zusammengefassten Mengen können mehrere Tage/Rezepte erscheinen. Der vollständige Rezeptname bleibt im Titel bzw. der Beschriftung zugänglich.
- Zusatzartikel sind weiterhin einer Woche, keinem konkreten Tag zugeordnet. Deshalb bleiben sie während ihrer Woche sichtbar und verschwinden erst nach dem Wochenwechsel. Abgewählte Vorräte und offene Mengen wie bisher; bei einer anderen verbleibenden Menge wird die Markierung erneut geprüft.
- Keine Änderung am Google-Sheet oder Schema; lokale Offline-Funktion bleibt erhalten.

## Bring!: offizielle Möglichkeiten und Grenzen

Stand 29.12.2026: Laut [Bring!-Hilfecenter](https://www.getbring.com/help-center-main-categories/weitere-gerate) gibt es keine öffentliche API zum direkten Schreiben in eine Einkaufsliste. Die [offizielle Rezept-Import-Dokumentation](https://sites.google.com/getbring.com/bring-import-dev-guide/web-to-app-integration) beschreibt den Import von öffentlich abrufbaren Rezept-URLs über einen Deeplink, keine API für beliebige private Listen. Die [Bring!-Import-Integration](https://api.getbring.com/rest/bringrecipes/deeplink) benötigt die URL einer für Bring! erreichbaren Rezeptseite, nicht eine private Google-Datei oder lokal berechneten Text. Die Bring!-Suche erlaubt laut [Hilfecenter](https://www.getbring.com/help-center-main-categories/listen-und-artikel) die Mengenangabe vor dem Artikelnamen (z. B. „2 kg Äpfel“). Nicht dokumentiert ist ein zuverlässiger Mehrzeilen-Listenimport aus beliebigem Text.

Daher keine inoffiziellen APIs, keine Bring!-Zugangsdaten, kein neuer Server und keine öffentlichen Nutzerdaten. Der System-Teilen-Dialog ist eine ergebnisoffene Option: Browser/OS und Ziel-App entscheiden, ob Bring! zur Auswahl steht und was tatsächlich übernommen wird. Ein erfolgreich abgeschlossener System-Dialog ist keine Bestätigung eines Einkaufslistenimports.

## Nutzung

1. **Einkauf** öffnen und Bedarf anhand der Tage/Rezepte prüfen; vorhandene Vorräte abwählen.
2. **An Bring! übergeben** wählen. Nur benötigte aktuelle Artikel erscheinen; Quellen und Rezeptnamen werden nicht geteilt. Menge vor Artikelname, eine Zeile pro Artikel; unklare Mengen sind kenntlich gemacht.
3. Wenn verfügbar, **Mit App teilen …** antippen und prüfen, ob Bring! als Empfänger angeboten wird. Falls Bring! angeboten wird, dort die gewünschte Liste auswählen (sofern möglich) und kontrollieren, welche Artikel tatsächlich ankommen. Bei Abbruch oder fehlender Unterstützung bleibt die Kopieralternative.
4. **Gesamte Liste kopieren** für die gesamte Liste oder je Zeile einzeln kopieren und in die Bring!-Suche einfügen. Unterstützt die Zwischenablage den Zugriff nicht, Text im angezeigten Feld manuell markieren und kopieren. Der Link zur offiziellen Bring!-Webanwendung ist optional. Nicht ungeprüft erneut teilen, um Duplikate zu vermeiden.
5. Die eigentliche Einkaufslistenverwaltung geschieht weiterhin in Bring!; kein Rückabgleich von Bring!-Einkaufshaken.

## Isolierter offizieller Rezept-Importtest

Nach Veröffentlichung [Testseite](https://breilein.github.io/essen/a07-bring/) online öffnen. Sie enthält ein vollständig fiktives Rezept mit drei Zutaten als statische schema.org-Rezeptdaten und einen expliziten offiziellen Deeplink-Aufruf für genau diese öffentliche Test-URL. Keine Daten aus der Wochenmenü-App werden dabei verwendet. Prüfe auf Android, ob Bring! öffnet und welche Zutaten erscheinen. Verwende möglichst eine separate Test-Einkaufsliste und entferne Testartikel danach. Der Test zeigt nur die Machbarkeit des offiziellen Rezeptimports, nicht eine Übernahme der dynamischen privaten Wochenliste.

## Qualitätssicherung und Abnahme

Node: neue Prüffälle für heutige/abgelaufene Tage, Quellen, undatierte Zusatzartikel, Vorrats-Neuberechnung, Format, Ausschlüsse und isolierten URL-Test. Chromium: Quellenbeschriftung, simulierter Web-Share einschließlich Abbruch, Einzel-/Gesamtkopie und Fallback, Tageswechsel, vergangene Wochen, mobile Darstellung sowie bisherige Tests. Reale Android-Ziel-App und offizieller Bring!-Live-Aufruf müssen vom Nutzer nach Merge/Pages praktisch geprüft werden; keine automatisierte oder produktive Bring!-Übernahme behauptet. Vor Aktualisierung beider Geräte JSON-Sicherung empfohlen. Keine neue Datei, Freigabe oder Google-Konfiguration nötig.
