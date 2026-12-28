# PPMS – Mitgliederverwaltung des Vereins Perspektive

Das Frontend der internen Mitgliederverwaltung: Mitglieder suchen, Termine im Kalender planen, den Dienstplan führen, Leistungen verwalten, sich im Team Nachrichten schreiben, Beratungen und Zahlungen erfassen, Mitglieder anlegen, Antrag drucken und Berichte exportieren. Alles auf Deutsch und Türkisch.

Gebaut mit Angular, eigenem CSS und `@angular/cdk` für Dialoge und Menüs. **Ohne weitere Angaben startet die Demo:** Alle Daten sind erfunden und liegen nur im Speicher. Alles lässt sich mit einem Backend verbinden, siehe [Demo und Backend](#demo-und-backend).

## Starten

Voraussetzung ist Node.js ab Version 24.15 (oder 22.22.3).

```bash
npm install
npm start
```

Danach http://localhost:4200 öffnen. Der Demo-Zugang ist schon eingetragen: `defne.duru` / `demo1234`.

| Befehl                      | Wofür                                                  |
| --------------------------- | ------------------------------------------------------ |
| `npm start`                 | Entwicklungsserver, lädt bei Änderungen neu            |
| `npm run start:backend`     | dasselbe, aber mit Backend statt Demo                  |
| `npm test -- --watch=false` | alle Unit-Tests einmal ausführen                       |
| `npm run build`             | fertige Dateien in `dist/perspektive-frontend/browser` |

Zum Hosten den Inhalt von `dist/perspektive-frontend/browser` hochladen, und zwar ins Hauptverzeichnis einer Domain oder Subdomain. Unbekannte Adressen müssen `index.html` liefern, sonst funktionieren direkte Links wie `/mitglieder/2019-200716` nicht. Für GitHub Pages erledigt das der Workflow `.github/workflows/deploy.yml`, der nach jedem Push auf `main` testet, baut und veröffentlicht. Für Netlify erledigt das `public/_redirects`, für Apache `public/.htaccess`. Suchmaschinen sind über `src/index.html` ausgeschlossen.

## Gut zu wissen

- **In der Demo ist nach dem Neuladen der Seite alles wieder wie am Anfang.** Im Browser gespeichert (localStorage) werden nur die Demo-Sitzung, die Sprache und die gewählte Darstellung (Farbe und Schrift).
- Der Demo-Login ist **keine echte Anmeldung** und schützt nichts.
- Als „heute“ gilt in der Demo fest der 10.12.2026. Die Uhrzeit ist fest 10:30. Beides kommt nur aus `src/app/core/heute.ts`.
- Öffnungszeiten: Dienstag bis Freitag 9 bis 13 Uhr, Samstag 10 bis 15 Uhr. Nur in dieser Zeit sollen Kund:innen später selbst buchen können. Mitarbeiter:innen können Termine auch außerhalb eintragen, an jedem Wochentag von 8 bis 17 Uhr (dieser Rahmen ist angenommen). Montag und Sonntag erscheinen in der Woche nur, wenn dort ein Termin geplant ist. Der Kalender tönt diese Zeiten leicht, der Termin-Dialog weist darauf hin. Alles dazu steht in `src/app/core/termine.ts`, auch die möglichen Dauern.
- Tag und Woche lassen sich im Kalender vergrößern: mit zwei Fingern, mit Strg und Mausrad oder mit den Knöpfen links oben im Raster. Am Handy steht dort stattdessen eine Liste.
- In der Ansicht „Liste“ findet „Name suchen“ Termine in den gezeigten 60 Tagen, auch von Personen ohne Mitgliedschaft.
- Im Kalender öffnet „PDF“ den Druckdialog des Browsers, dort „Als PDF speichern“ wählen. Gedruckt wird der angezeigte Zeitraum. Telefonnummern stehen nur bei Nichtmitgliedern dabei.
- Auch der Dienstplan hat einen Knopf „PDF“. Gedruckt wird die gezeigte Woche. Noch nicht gespeicherte Tage sind auf dem Blatt so gekennzeichnet.
- Wer in einem Fenster etwas eingegeben hat und es mit Esc, dem X oder einem Klick daneben schließt, wird vorher gefragt. „Abbrechen“ schließt sofort. Das Termin-Fenster fragt nicht, es merkt sich die Eingaben. Strg+Enter speichert.
- „Neues Mitglied“ und „Neuer Termin“ stehen auf jeder Seite oben rechts, am Handy als Symbole. Knöpfe, die nur zu einer Seite gehören, stehen dort neben der Überschrift. In der Akte ist das Mitglied beim neuen Termin schon eingetragen.
- Unter „Darstellung“ im Seitenmenü wählt jede Person Farbe (Türkis, Kräftig, Grau) und Schrift (Inter, Nunito, Source Sans, Atkinson) für ihr Gerät. Standard sind Türkis und Inter. Gedruckt wird immer mit diesem Standard.
- Im Dienstplan steht, wer an welchem Tag da ist und wann es keine Termine gibt (Feiertag, Betriebsurlaub, einzelne Stunden). Gesetzliche Feiertage trägt das Backend selbst ein, in der Demo stehen ein paar als Beispiel. Jeden Tag kann eine anwesende Person für die Rezeption eingetragen werden, sie berät an dem Tag nicht. „Vorige Woche übernehmen“ füllt die noch leeren Tage der gezeigten Woche mit den Personen vom selben Wochentag der Woche davor, die Rezeption bleibt leer. Änderungen an Anwesenheit und Rezeption gelten erst nach „Änderungen speichern“. Mit ungespeicherten Änderungen lässt sich die Seite nicht verlassen.
- Termine sind normalerweise „Allgemein“, also ohne feste Berater:in. Alle können jede Leistung übernehmen, deshalb sind so viele Termine gleichzeitig möglich, wie laut Dienstplan Personen da und nicht an der Rezeption sind. Ist für einen Tag nichts eingetragen, gelten alle als anwesend, die im Dienstplan stehen.
- „Aufgaben“ sehen und abhaken alle. Löschen (im Fenster der Aufgabe) darf nur, wer eine Aufgabe angelegt hat, und wer das Recht `fremdes_loeschen` hat. Erledigte lassen sich wieder öffnen. Auf der Übersicht und als Zahl im Menü stehen die offenen Aufgaben, die heute fällig oder überfällig und für einen selbst oder für alle sind.
- Unter „Dateien“ liegen allgemeine Dateien wie leere Formulare und Vorlagen in Ordnern, Unterlagen von Mitgliedern gehören in die Akte. Erlaubt sind PDF, Fotos und Office-Dateien bis 10 MB (`src/app/core/dateien.ts`). Gelöschte Dateien bleiben 30 Tage im Papierkorb. Eine Datei löschen darf, wer sie hochgeladen hat oder das Recht `fremdes_loeschen` hat, Ordner nur mit diesem Recht. In der Demo bleibt Hochgeladenes bis zum Neuladen.
- „Nachrichten“ ist ein Chat nur zwischen Mitarbeiter:innen, mit „Alle“, Gruppen und Direktnachrichten. `/` fügt einen Termin ein, `\` ein Mitglied. Beides lässt sich in der Nachricht anklicken und zeigt immer den aktuellen Stand. Man sieht zuerst die neuesten 100 Nachrichten, „Ältere anzeigen“ lädt je 100 mehr. Eigene Nachrichten lassen sich für alle löschen, der Knopf erscheint beim Darüberfahren, am Handy nach dem Antippen der Nachricht. Enter sendet, an Handy und Tablet macht es eine neue Zeile. Personen hinzufügen dürfen alle in der Gruppe. Umbenennen und Personen entfernen dürfen nur, wer sie angelegt hat, und Admins. Nachrichten verschwinden nach einem Jahr. In der Demo antwortet niemand.
- Die Listen unter „Berichte“ (CSV) gibt es nur mit dem Recht `export`. Beim Vergleich mit dem Vorjahr zählt das Vorjahr nur bis zum selben Tag.
- Mit Backend kann die Anmeldung zusätzlich einen Code aus 6 Ziffern verlangen, der per E-Mail kommt. Die Demo kommt ohne aus.
- SMS gibt es noch nicht, die Online-Buchung ist eine eigene Website (siehe unten) und noch nicht online. Beim Absagen wird niemand automatisch benachrichtigt.
- Steht in einer Akte „Daten prüfen“, vergleicht man Vorname, Nachname und Geburtsdatum mit der Person. Erst das Speichern im Dialog „Prüfen“ lässt den Hinweis verschwinden. Danach ändert Name und Geburtsdatum nur, wer das Recht `name_aendern` hat.
- In der Akte legen alle Notizen an und setzen jemanden mit Grund auf die Sperrliste. Aufgehobene Einträge bleiben stehen. Beim Termin gibt es dazu nur eine Warnung.
- Ab dem Beginn eines Termins lässt sich „Erschienen“ oder „Nicht erschienen“ eintragen, auf der Übersicht und im Termin-Fenster. Ein zweiter Klick nimmt es zurück.
- Die Mitgliederliste zeigt 50 Mitglieder je Seite. „Zurück“ aus einer Akte führt wieder auf dieselbe Seite. Ein Klick auf eine Überschrift sortiert alle Treffer, nicht nur die Seite. Nach SVN geht das nicht.
- Der Jahresbeitrag ist ab 2026 für alle 59 €. Er steht nur in `src/app/core/beitraege.ts`, für eine Erhöhung kommt dort eine Zeile dazu (und im Backend). Zahlen lässt sich nur bis zum Jahr in `STEHT_FEST_BIS`. Bis alles gezahlt ist, gilt ein Jahr als „teilweise bezahlt“. Vor 2026 macht jede Zahlung das Jahr bezahlt. Offen sein können nur Jahre ab 2020.
- Jede SVN gibt es nur einmal: „Neues Mitglied“ bietet bei einer vergebenen SVN das vorhandene Mitglied an. Passt die SVN nicht zum Geburtsdatum oder stimmt die Prüfziffer nicht, gibt es nur eine Warnung. Bei gleichem Vor- und Nachnamen samt Geburtsdatum warnt ein Dialog, anlegen lässt sich trotzdem.
- „Neues Mitglied“ merkt sich die Eingaben beim Verlassen der Seite, nur im Speicher. Nach dem Anlegen, beim Abmelden oder mit „Abbrechen“ sind sie weg.
- Beim Anlegen kann man „Zahlt später“ wählen, dann ist das Jahr offen.
- Telefon und E-Mail prüft `src/app/core/kontakte.ts`, mit denselben Regeln wie das Backend. Den Ort zur PLZ kennt `src/app/core/orte.ts`, die Sprachen zum Anklicken stehen in `src/app/shared/sprachwahl.ts`.
- Bei der Adresse steht im Länderfeld oben nur Österreich, bei Staatsangehörigkeit und Herkunft auch die Türkei. Alle anderen Länder folgen darunter.
- Pflichtfelder haben ein „*“, das kommt von selbst durch die Prüfung `pflicht`.
- Beim Datum setzt das Feld die Punkte beim Tippen selbst, bei der SVN das Leerzeichen. Der Kalenderknopf lässt sich mit `[kalender]="false"` ausschalten. Die Länder zur Auswahl stehen in `src/app/core/laender.ts`, gespeichert wird immer der deutsche Name.
- In der Akte lassen sich unter „Dokumente“ PDF, Fotos und Word-Dateien bis 10 MB hochladen. Der unterschriebene Antrag (PDF oder Foto) hat dort auch später seinen eigenen Knopf. Mit Backend lassen sich die Dateien dort auch öffnen.
- Nur mit Backend gibt es die Seiten „Zugänge“ und „Protokoll“ (mit den Rechten `zugaenge` und `protokoll`) und „Passwort ändern“ beim eigenen Namen. Der Benutzername eines Zugangs lässt sich ändern, die Beratungen bleiben bei der Person. Das Protokoll gibt es als CSV für einen Zeitraum. Läuft die Anmeldung ab, meldet man sich in einem Fenster neu an und macht dort weiter, wo man war. Meldet sich jemand anderer an, wird alles neu geladen.
- In der Demo zeigen die Berichte die Zahlen für alle 8.742 Mitglieder. Im Speicher liegen 25 davon als Beispiele, nur diese stehen in der Liste und im CSV-Export.

## Demo und Backend

Die Seiten kennen nur die dreizehn abstrakten Klassen in **`src/app/core/services.ts`**: `AuthService`, `MemberService`, `LeistungService`, `DienstplanService`, `TerminService`, `AufgabenService`, `DateienService`, `NachrichtenService`, `StatsService`, `ReportService`, `VereinService` sowie `ZugangService` und `ProtokollService` (nur mit Backend). Was dahinter steckt, steht in `src/app/core/dienste.ts`.

**Ohne weitere Angaben entsteht immer die Demo.** Daraus wird auch die öffentliche Seite gebaut. Die Build-Konfiguration `backend` tauscht nur vier kleine Dateien aus (`fileReplacements` in `angular.json`):

| Demo              | mit Backend               | Unterschied                                                                      |
| ----------------- | ------------------------- | -------------------------------------------------------------------------------- |
| `core/dienste.ts` | `core/dienste.backend.ts` | Alles kommt vom Server, die Beispieldaten sind nicht dabei                       |
| `zusatz.ts`       | `zusatz.backend.ts`       | Seiten „Zugänge“ und „Protokoll“, „Passwort ändern“, mit ihren türkischen Texten |
| `core/heute.ts`   | `core/heute.backend.ts`   | echtes Datum und echte Uhrzeit                                                   |
| `core/demo.ts`    | `core/demo.backend.ts`    | nichts ist vorausgefüllt, der Hinweis auf den Demo-Zugang fehlt                  |

Mit Backend starten:

```bash
npm run start:backend
```

Das Backend muss dafür auf `http://127.0.0.1:8000` laufen. Alles unter `/api` leitet der Entwicklungsserver dorthin weiter (`proxy.conf.json`). Fertig gebaut wird mit `npm run build:backend`, das Ergebnis liegt in `dist/ppms-backend`.

**Ein neuer Dienst** braucht beide Umsetzungen, in `core/mock/` und in `core/http/`. Zu beachten ist dabei:

- **Fehlgeschlagene Anfragen** meldet eine einzige Stelle in `core/http/`, auf Deutsch und Türkisch. Die Anfrage endet dann ohne Wert. Was gespeichert wird, gilt also erst als gespeichert, wenn ein Wert kommt. Bis dahin bleibt ein Dialog mit den Eingaben offen.
- **Namen und SVN stehen nie in einer Adresse**, weder in Anfragen noch oben im Browser. Gesucht und gefiltert wird deshalb per POST. Im Browser steht mit Backend höchstens die Mitgliedsnummer.
- **Datum:** Alle Datumswerte sind Texte im Format `TT.MM.JJJJ`.
- **Personen** zählen überall nach der id, denn zwei können gleich heißen.

Darauf müssen Frontend und Backend gemeinsam achten:

- **Zugriffsschutz:** Der Guard in `src/app/core/auth.guard.ts` und die Rechte in der Sitzung blenden nur aus. Jede Anfrage muss der Server selbst prüfen.
- **Termine:** Ob noch jemand frei ist, prüft der Server beim Speichern selbst, nach denselben Regeln wie `istFrei()` in `src/app/core/termine.ts`. Ändert sich dort etwas, muss es auch am Server geändert werden.
- **Öffnungszeiten:** Die Online-Buchung darf nur Termine annehmen, die von Anfang bis Ende in `oeffnungszeit()` liegen (Regel: `inOeffnungszeit()` in `src/app/core/termine.ts`). Mitarbeiter:innen dürfen darüber hinausgehen. Der Server muss deshalb prüfen, wer bucht.

## Website für Kund:innen

Die Online-Buchung ist ein zweites Angular-Projekt im Ordner `website/` (in `angular.json` der Eintrag `website`). Sie braucht das Backend, eine Demo gibt es nicht. **Ein Push stellt sie nicht online**, und `npm run build`, `npm test` und die öffentliche Demo bleiben ohne sie.

```bash
npm run start:website   # http://localhost:4300, /api geht an http://127.0.0.1:8000
npm run test:website
npm run build:website   # Ergebnis in dist/website/browser
```

Alles steht auf einer Seite: Leistung, Tag und Uhrzeit, Daten, Datenschutz. Dazu kommen die zwei Seiten hinter den Links aus den E-Mails, `/bestaetigen#token` und `/termin#token`. Von selbst passiert dort nichts. Das Token wird gleich aus der Adresszeile genommen und bleibt nur im Speicher. Gespeichert wird im Browser nur die Sprache.

Aus `src/app` verwendet die Website Textfeld, Sprachumschalter, Rückfrage-Dialog, Prüfungen, Übersetzung, Datumsfunktionen und `styles.css`. Ausgetauscht werden drei Dateien (`fileReplacements`), damit nichts aus der Mitgliederverwaltung mitkommt:

| Mitgliederverwaltung | Website                      | Unterschied               |
| -------------------- | ---------------------------- | ------------------------- |
| `core/heute.ts`      | `website/src/heute.ts`       | echtes Datum in Wien      |
| `i18n/tr.ts`         | `website/src/i18n/tr.ts`     | nur die Texte der Website |
| `i18n/saetze.ts`     | `website/src/i18n/saetze.ts` | nur die Sätze der Website |

Namen von Leistungen kommen vom Server. Eine neue oder umbenannte Leistung braucht ihre türkische Fassung auch in `website/src/i18n/tr.ts`, sonst steht sie auf Deutsch da.

Vor dem Veröffentlichen: Der Webserver muss bei `/bestaetigen` und `/termin` die `index.html` liefern und `/api` zum Backend leiten. `website/src/index.html` sperrt Suchmaschinen noch aus.

## Aufbau

```text
public/                Logo und Favicon
website/               die Website für Kund:innen, siehe oben
src/schriften.css      die Schriftdateien aus den npm-Paketen
src/styles.css         Farben und ihre Varianten als CSS-Variablen, Knöpfe, Felder, Tabellen, Druck
src/app/
  core/                Daten und Regeln ohne Oberfläche
    services.ts        die Schnittstelle zu den Daten
    dienste.ts         was hinter der Schnittstelle steckt: Demo oder Backend
    mock/              Beispieldaten und ihre Umsetzung im Speicher
    http/              dieselben Dienste über das Backend
    models.ts          Typen und Auswahllisten
    heute.ts           das heutige Datum und die Uhrzeit
    svn.ts, suche.ts, dateien.ts, csv.ts, datum.ts, zahlen.ts, beitraege.ts, antrag.ts, termine.ts, nachrichten.ts
  i18n/                Deutsch und Türkisch
  layout/              Seitenmenü, Tab-Leiste am Handy, obere Leiste, Mitgliedersuche (Strg+K)
  pages/               login, uebersicht, kalender, dienstplan, leistungen, aufgaben, dateien, nachrichten, mitglieder, mitglied, neues-mitglied, berichte, zugaenge, protokoll
  shared/              Bausteine, die mehrere Seiten verwenden
```

## Texte und Übersetzungen

- **Einzelne Wörter und feste Texte** stehen auf Deutsch im Code: `{{ 'Speichern' | t }}`. Die türkische Fassung kommt in `src/app/i18n/tr.ts`, bei Texten, die es nur mit Backend gibt, in `i18n/tr-backend.ts`.
- **Sätze mit Zahlen oder Datum** stehen immer als ganzer Satz mit Platzhaltern in `src/app/i18n/saetze.ts`, weil die Wortstellung im Türkischen anders ist: `{{ 'anzahlInJahr' | satz: { n: 4, jahr: 2026 } }}`.
- Gespeicherte Werte wie Thema, Art und Status bleiben intern deutsch, übersetzt wird nur die Anzeige.
