# PPMS-Frontend

Mitgliederverwaltung des Vereins Perspektive in Wien. Aufbau, Befehle, Übersetzungen und der Weg zum Backend stehen im [README](README.md), bitte zuerst lesen. Hier stehen die Regeln, die beim Arbeiten gelten, und das Projektgedächtnis: was entschieden wurde und was offen ist.

Antworten, Texte in der Oberfläche, Kommentare und Commit-Nachrichten sind auf Deutsch.

## Projektgedächtnis

Aktuell halten: Neue Entscheidungen eintragen, Erledigtes und Überholtes löschen. Nur Dinge, die nicht schon im Code oder im README stehen, und nichts Internes, denn die Datei ist öffentlich.

**Ziel**

- Alle Aufgaben des Vereins in einem eigenen System, auch die Terminbuchung, die bisher in einem fremden Programm läuft. Es soll einfacher zu bedienen sein als dieses.
- Geplant sind zwei Websites, eine für Mitarbeiter:innen (dieses Projekt) und später eine für Kund:innen. Beide nutzen ein gemeinsames Backend.

**Entschieden**

- Kund:innen verlangen selten eine bestimmte Person. Termine sind deshalb normalerweise „Allgemein“. Dort stehen alle Termine, eine eigene Spalte bekommt nur, wer einen eigenen Termin hat.
- Alle können jede Leistung übernehmen. Es gibt keine Zuordnung von Personen zu Leistungen.
- Gearbeitet wird in Teilzeit. Ein Häkchen im Dienstplan heißt „da während der Öffnungszeiten“, halbe Tage gibt es nicht.
- Jeden Tag sitzt abwechselnd eine Person an der Rezeption und berät an dem Tag nicht. Eingeteilt wird im Dienstplan von Hand.
- Namen und Dauer der Leistungen sind vom Verein vorgegeben. Nicht umbenennen oder kürzen.
- Auf der Übersicht stehen volle Namen, nicht abgekürzt.
- Die Übersicht zeigt nur, was heute zählt: neue Nachrichten, Termine, Aufgaben, freie Zeiten, „Bitte prüfen“ und die Kennzahlen. Alle Auswertungen stehen unter „Berichte“.
- Das Seitenmenü soll am Computer ohne Scrollen Platz haben. Bei einem neuen Punkt auch bei 600 px Höhe nachsehen.
- „Dateien“ ist nur für Allgemeines wie Formulare. Unterlagen von Mitgliedern gehören in die Akte.
- „Neues Mitglied“ und „Neuer Termin“ stehen auf jeder Seite oben, immer am selben Platz. Die Knöpfe einer Seite stehen getrennt davon neben der Überschrift und sind hell. Kräftig gefärbt ist oben nur „Neuer Termin“.
- Der Antrag wird erst nach dem Speichern gedruckt, damit die richtige Mitgliedsnummer darauf steht. Er hat zwei Seiten, hinten steht der Datenschutz, und ist immer deutsch. Den Wortlaut gibt der Verein vor.
- Die Ansprechperson für den Datenschutz kommt vom Backend. Ihr Name gehört nicht in dieses Projekt.
- Der Jahresbeitrag ist für alle gleich, 2026 und 2027 sind es 59 €. Er lässt sich in Teilen zahlen, bis alles da ist, steht dort „teilweise bezahlt“.
- Eine Mitgliedschaft gilt für das Kalenderjahr, egal in welchem Monat unterschrieben wird. Wer im Dezember zahlt oder eintritt, ist mit diesem einen Beitrag auch im nächsten Jahr Mitglied, egal ob neu, schon lange dabei oder zurückgekehrt.
- Leistungen legen nur Admins an und ändern sie. Dienstplan, Sperren und Termine ändern alle.
- Eine Sperre darf beliebig lange dauern. Termine liegen höchstens 1 Jahr in der Zukunft.
- Hat dieselbe Person zur selben Zeit schon einen Termin, warnt die Oberfläche vor dem Anlegen. Trotzdem anlegen ist erlaubt.
- Wer wieder eintritt, bekommt kein neues Mitglied, das alte wird wieder aktiv.
- Mitarbeiter:innen tragen Termine zwischen 8 und 17 Uhr ein.
- Farbe und Schrift wählt jede Person selbst, weil die Mitarbeiter:innen Verschiedenes wollten. Standard sind Türkis und Inter.
- Der Chat „Nachrichten“ ist nur für Mitarbeiter:innen, mit Team-Chats und Direktnachrichten. `/` fügt einen Termin ein, `\` ein Mitglied. Nachrichten werden nach 1 Jahr gelöscht.
- Der Vergleich mit dem Vorjahr zählt dort nur bis zum selben Tag, sonst sähe jedes Jahr bis Dezember schlecht aus.
- Exporte stehen im Protokoll, weil sie auch SVN enthalten.
- Notizen ändern und löschen alle. Einträge der Sperrliste ändern alle, löschen nur, wer sie angelegt hat, und Admins. Wer einen Eintrag angelegt hat, steht immer dabei.
- Dokumente in der Akte benennt um und löscht, wer sie hochgeladen hat, und Admins.
- Gruppen im Chat legen alle an und können sie verlassen. Ändern dürfen sie, wer sie angelegt hat, und Admins, beide nur als Mitglied. Ist niemand davon in der Gruppe, dürfen es alle darin.
- Alte Nachrichten gibt beim Hinzufügen nur frei, wer die Gruppe angelegt hat. Ohne Häkchen sieht die neue Person nichts Älteres.
- Admins löschen Nachrichten anderer nur in „Alle“ und in Gruppen, in denen sie selbst sind, nie in Direktnachrichten.
- Im Chat haben die Nachrichten möglichst viel Platz: am Computer lässt sich die Liste ausblenden, am Handy fehlt im offenen Chat die Tab-Leiste. Die randlose Variante wurde verworfen, sie wirkte überladen.

**Offen**

- Jahresbeitrag ab 2028, eine Erhöhung ist vorgesehen.
- Den Chat auf einem echten Handy und iPad ausprobieren, vor allem mit offener Bildschirmtastatur.
- Website für Kund:innen mit Online-Buchung, SMS an Kund:innen.
- Später möglich: wiederkehrende Aufgaben, Aufgaben direkt aus Akte oder Chat, Dateien anheften, Berichte nach Jahr und zum Drucken.
- Gewünscht, aber erst nach dem Backend. Sobald es fertig ist, von selbst daran erinnern:
  - Briefvorlagen wie Vollmacht, Einspruch und Bestätigung, Name und Adresse sind schon ausgefüllt.
  - Fristen wie Einspruch oder Klage, möglichst über die Aufgaben: Erinnerung einige Tage vorher und Warnung auf der Übersicht.
  - Offene und teilweise bezahlte Beiträge als Liste zum Herunterladen unter „Berichte“.
  - Zahlungserinnerung für offene Mitgliedsbeiträge, als Brief oder E-Mail.
  - „Erschienen“ oder „nicht erschienen“ mit einem Klick beim Termin, später auch als Auswertung.
  - Checkliste „Bitte mitbringen“ für jede Leistung, auf Deutsch und Türkisch zum Ausdrucken. Sie hilft auch beim Einschulen neuer Mitarbeiter:innen.
- Weitere Ideen für die Übersicht: wer heute im Dienst ist, Auslastung der Woche, nächste Schließtage.
- Den Zoom im Kalender auf einem echten iPad ausprobieren. In Safari am Mac geht er vermutlich nur über die Knöpfe.

**Backend**

- Das Frontend hat genug Funktionen. Neue kommen erst wieder dazu, wenn das Backend steht.
- Anmeldung, Mitglieder, Aufgaben, Dateien, Leistungen, Dienstplan, Termine, Übersicht, Berichte und Nachrichten sind angeschlossen, aber nur mit der Build-Konfiguration `backend`, siehe README. Als Nächstes die Website für Kund:innen.
- Das Backend hat ein eigenes, privates Repository. Nichts davon gehört hierher.
- Die öffentliche Seite auf GitHub Pages ist eine Demo und bleibt bei den Beispieldaten. Sie darf weder kaputtgehen noch echte Daten zeigen.
- Ein Link zu einem Dokument zeigt bei abgelaufener Anmeldung nur die Fehlerantwort des Servers.
- Bevor echte Daten hineinkommen, müssen Hosting, Sicherungen und die Übernahme der alten Daten fertig umgesetzt sein.

## Daten und Datenschutz

- **Dieses Repo ist öffentlich.** Keine echten Mitgliederdaten, Zugangsdaten oder internen Unterlagen ins Projekt, auch nicht in Tests, Kommentare oder Screenshots.
- Beispieldaten immer neu erfinden und nie aus Vorlagen oder Unterlagen des Vereins übernehmen. Erfundene SVN haben absichtlich eine falsche Prüfziffer, E-Mail-Adressen enden auf `example.com`. Tests prüfen das.
- Im `localStorage` liegen nur Demo-Sitzung, Sprache, Farbe und Schrift, alles andere nur im Speicher.
- Namen und SVN kommen nie in eine Adresse. Mit Backend steht oben im Browser höchstens die Mitgliedsnummer.
- Die Entwürfe von „Neues Mitglied“ und vom Termin-Fenster liegen nur im Speicher, nie in `localStorage` oder `sessionStorage`. Beim Abmelden sind sie weg.
- Nichts von fremden Servern laden, auch keine Schriften (DSGVO). Die Schriften kommen aus `@fontsource/*`, siehe `src/schriften.css`.

## Code

- Einfach und gut lesbar schreiben. Nichts einbauen, was nicht verlangt wurde.
- Kein Angular Material, kein Bootstrap, keine Chart-Bibliothek. Dialoge und Menüs kommen aus `@angular/cdk`, Icons aus `@lucide/angular`.
- Komponenten holen Daten nur über die Klassen in `src/app/core/services.ts`, nie direkt aus `core/mock`.
- Datum und Uhrzeit von jetzt kommen nur aus `src/app/core/heute.ts`, nie aus `new Date()`.
- Was sich zwischen Demo und Backend unterscheidet, steht in den Dateien, die `angular.json` austauscht. Nur wo es nicht anders geht, fragt eine Seite `IST_DEMO` aus `core/demo.ts` ab.
- Ein Dialog, der speichert, schließt erst, wenn das Speichern gelungen ist. Bei einem Fehler bleiben die Eingaben stehen.
- Wer einen Termin, eine Sperre, eine Leistung oder einen Tag im Dienstplan ändert, gibt dem Dienst auch das Bisherige mit. So überschreibt niemand, was jemand anderer inzwischen geändert hat. Nach dem Dialog lädt die Seite neu, auch nach „Abbrechen“.
- Das Termin-Fenster behält ungespeicherte Eingaben, außer nach „Abbrechen“. Hat inzwischen jemand den Termin geändert, gelten sie nicht mehr.
- Der offene Kalender lädt alle 30 Sekunden still neu, aber nicht in einem verdeckten Tab und nicht hinter einem Dialog.
- Namen vergleicht die Suche überall mit `einfach()` aus `suche.ts`: „kirdal“ findet „Kırdal“.
- Öffnungszeiten, freie Zeiten und alle Regeln für Termine stehen nur in `src/app/core/termine.ts`. Kund:innen dürfen nur in den Öffnungszeiten buchen, Mitarbeiter:innen auch außerhalb und an jedem Wochentag.
- Der Dienstplan lässt sich mit ungespeicherten Änderungen nicht verlassen. Das muss auch bei neuen Wegen von der Seite so bleiben.
- Abfragen, die sich wiederholen, brauchen ein `catchError` im `switchMap`. Sonst legt ein einziger Ausfall die Seite lahm.
- Kalender, Dienstplan und Termine in der Akte zeigen bei einem Ausfall `app-ladefehler` und nie eine leere Liste. Sonst sähe alles frei aus.
- Die Übersicht ist die Startseite und soll klein bleiben. Große Teile wie den Termin-Dialog erst beim Klick laden.
- Jeder sichtbare Text braucht auch eine türkische Fassung.

## Gestaltung

- Farben, Radien und Schatten nur über die CSS-Variablen in `src/styles.css`. Abstände im 4-px-Raster.
- Neue Farben in allen drei Farbvarianten ansehen. Die Varianten gelten nur am Bildschirm, gedruckt wird immer Türkis mit Inter.
- Auf der Übersicht ist der nächste Termin in der Akzentfarbe getönt und ein eigener Termin gelb, auch in den anderen Farbvarianten. Farbe nie als einziges Zeichen verwenden, es steht immer auch ein Text dabei.
- Neue `:hover`-Regeln nur in `@media (hover: hover)`, sonst bleiben sie am Handy nach dem Antippen stehen.
- Am Handy zeigen Tag und Woche im Kalender eine Liste statt des Zeitrasters.
- Das Logo nicht umfärben, beschneiden oder nachzeichnen.
- Unter 768 px ersetzt die Tab-Leiste unten das Seitenmenü.
- Änderungen an der Oberfläche auf Deutsch **und** Türkisch und auch in Handy-Breite ansehen (320 bis 430 px). Unterschiedlich lange Wörter verschieben sonst leicht das Layout.

## Vor dem Abschluss

```bash
npx prettier --check src
npm test -- --watch=false
npm run build
npm run build:backend
```

## Git

- **Jeder Push auf `main` geht sofort online** auf https://mehmet-akif-aslanoglu.github.io/ppms/. Nur committen, pushen oder nach `main` übernehmen, wenn es ausdrücklich verlangt wurde.
- Neue Funktionen auf einem eigenen Zweig entwickeln.
- Die Seite liegt dort unter `/ppms/`. Pfade zu Dateien aus `public/` deshalb ohne führenden Schrägstrich schreiben.
