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
- Namen und Dauer der Leistungen sind vom Verein vorgegeben. Nicht umbenennen oder kürzen.
- Auf der Übersicht stehen volle Namen, nicht abgekürzt.
- „Neues Mitglied“ und „Neuer Termin“ stehen auf jeder Seite oben, immer am selben Platz. Die Knöpfe einer Seite stehen getrennt davon neben der Überschrift und sind hell. Kräftig gefärbt ist oben nur „Neuer Termin“.
- Farbe und Schrift wählt jede Person selbst, weil die Mitarbeiter:innen Verschiedenes wollten. Standard sind Türkis und Inter.
- Der Chat „Nachrichten“ ist nur für Mitarbeiter:innen, mit Team-Chats und Direktnachrichten. `/` fügt einen Termin ein, `\` ein Mitglied. Nachrichten werden nach 1 Jahr gelöscht.
- Im Chat haben die Nachrichten möglichst viel Platz: am Computer lässt sich die Liste ausblenden, am Handy fehlt im offenen Chat die Tab-Leiste. Die randlose Variante wurde verworfen, sie wirkte überladen.

**Nur angenommen, noch nicht bestätigt**

- Mitarbeiter:innen tragen Termine zwischen 8 und 17 Uhr ein.

**Offen**

- Chat: Es fehlt noch das Backend. Offen ist auch, wer Gruppen ändern darf.
- Den Chat auf einem echten Handy und iPad ausprobieren, vor allem mit offener Bildschirmtastatur.
- Fehlermeldungen beim Laden fehlen fast überall, siehe README.
- Website für Kund:innen mit Online-Buchung, SMS an Kund:innen.
- Weitere Ideen für die Übersicht: wer heute im Dienst ist, Auslastung der Woche, nächste Schließtage.
- Den Zoom im Kalender auf einem echten iPad ausprobieren. In Safari am Mac geht er vermutlich nur über die Knöpfe.

**Backend, der nächste Schritt**

- Das Frontend hat genug Funktionen. Neue kommen erst wieder dazu, wenn das Backend steht.
- Reihenfolge: zuerst Anmeldung und Mitglieder, dann Leistungen, Termine und Dienstplan, dann Übersicht und Berichte, der Chat zum Schluss. Danach die Website für Kund:innen.
- Vorgesehen ist FastAPI, siehe README. Das Datenbankmodell ist für PostgreSQL entworfen und mit erfundenen Daten geprüft, vom Verein aber noch nicht bestätigt.
- Die Schnittstelle ist `src/app/core/services.ts`. Worauf der Server achten muss, steht im README unter „Darauf muss das Backend achten“.
- Mitarbeiter:innen werden nicht gelöscht, nur inaktiv gesetzt (Annahme aus dem Modell).
- Zu klären, bevor echte Daten hineinkommen: Rollen und Rechte, Fristen zum Aufbewahren und Löschen, wo der Server steht, welche alten Daten übernommen werden.
- Im Frontend dafür zu ändern: Die Personen stehen als feste Liste `BERATER` in `models.ts`. Adresse und Kontakte sind beim Bearbeiten der Stammdaten ein einziger Text. Notizen, Sperrliste und Dokumente lassen sich nur ansehen. Der Status einer Beratung lässt sich nicht ändern.
- Die öffentliche Seite auf GitHub Pages ist eine Demo und bleibt bei den Beispieldaten. Beim Anschließen darf sie weder kaputtgehen noch echte Daten zeigen.

## Daten und Datenschutz

- **Dieses Repo ist öffentlich.** Keine echten Mitgliederdaten, Zugangsdaten oder internen Unterlagen ins Projekt, auch nicht in Tests, Kommentare oder Screenshots.
- Beispieldaten immer neu erfinden und nie aus Vorlagen oder Unterlagen des Vereins übernehmen. Erfundene SVN haben absichtlich eine falsche Prüfziffer, E-Mail-Adressen enden auf `example.com`. Tests prüfen das.
- Im `localStorage` liegen nur Demo-Sitzung, Sprache, Farbe und Schrift, alles andere nur im Speicher.
- Nichts von fremden Servern laden, auch keine Schriften (DSGVO). Die Schriften kommen aus `@fontsource/*`, siehe `src/schriften.css`.

## Code

- Einfach und gut lesbar schreiben. Nichts einbauen, was nicht verlangt wurde.
- Kein Angular Material, kein Bootstrap, keine Chart-Bibliothek. Dialoge und Menüs kommen aus `@angular/cdk`, Icons aus `@lucide/angular`.
- Komponenten holen Daten nur über die Klassen in `src/app/core/services.ts`, nie direkt aus `core/mock`.
- Datum und Uhrzeit von jetzt kommen nur aus `src/app/core/heute.ts`, nie aus `new Date()`.
- Öffnungszeiten, freie Zeiten und alle Regeln für Termine stehen nur in `src/app/core/termine.ts`. Kund:innen dürfen nur in den Öffnungszeiten buchen, Mitarbeiter:innen auch außerhalb und an jedem Wochentag.
- Der Dienstplan lässt sich mit ungespeicherten Änderungen nicht verlassen. Das muss auch bei neuen Wegen von der Seite so bleiben.
- Abfragen, die sich wiederholen, brauchen ein `catchError` im `switchMap`. Sonst legt ein einziger Ausfall die Seite lahm.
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
```

## Git

- **Jeder Push auf `main` geht sofort online** auf https://mehmet-akif-aslanoglu.github.io/ppms/. Nur committen, pushen oder nach `main` übernehmen, wenn es ausdrücklich verlangt wurde.
- Neue Funktionen auf einem eigenen Zweig entwickeln.
- Die Seite liegt dort unter `/ppms/`. Pfade zu Dateien aus `public/` deshalb ohne führenden Schrägstrich schreiben.
