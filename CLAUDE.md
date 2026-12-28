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
- Die Übersicht zeigt nur, was heute zählt: neue Nachrichten, Termine, Aufgaben, freie Zeiten und „Bitte prüfen“. Kennzahlen und Auswertungen stehen unter „Berichte“.
- Das Seitenmenü soll am Computer ohne Scrollen Platz haben. Bei einem neuen Punkt auch bei 600 px Höhe nachsehen.
- „Dateien“ ist nur für Allgemeines wie Formulare. Unterlagen von Mitgliedern gehören in die Akte.
- „Neues Mitglied“ und „Neuer Termin“ stehen auf jeder Seite oben, immer am selben Platz. Die Knöpfe einer Seite stehen getrennt davon neben der Überschrift und sind hell. Kräftig gefärbt ist oben nur „Neuer Termin“.
- Der Antrag wird erst nach dem Speichern gedruckt, damit die richtige Mitgliedsnummer darauf steht. Er hat zwei Seiten, hinten steht der Datenschutz, und ist immer deutsch. Den Wortlaut gibt der Verein vor.
- Die Ansprechperson für den Datenschutz kommt vom Backend. Ihr Name gehört nicht in dieses Projekt.
- Der Jahresbeitrag ist für alle gleich, 2026 und 2027 sind es 59 €. Er lässt sich in Teilen zahlen, bis alles da ist, steht dort „teilweise bezahlt“.
- Eine Mitgliedschaft gilt für das Kalenderjahr, egal in welchem Monat unterschrieben wird. Wer im Dezember zahlt oder eintritt, ist mit diesem einen Beitrag auch im nächsten Jahr Mitglied, egal ob neu, schon lange dabei oder zurückgekehrt. Ausnahme ab 2026: Gab es im selben Jahr vorher schon eine Beratung, kostet jedes Jahr extra.
- Wer nicht berät, bekommt beim Zugang kein Häkchen „Im Dienstplan“. Aufgaben und Nachrichten bekommt die Person trotzdem.
- Gesetzliche Feiertage trägt das Backend selbst als Sperren ein. Eine gelöschte kommt nicht wieder. Der 24. und der 31.12. sind nicht dabei.
- Leistungen legen nur Admins an und ändern sie. Dienstplan, Sperren und Termine ändern alle.
- Eine Sperre darf beliebig lange dauern. Termine liegen höchstens 1 Jahr in der Zukunft.
- Hat dieselbe Person zur selben Zeit schon einen Termin, warnt die Oberfläche vor dem Anlegen. Trotzdem anlegen ist erlaubt.
- Wer wieder eintritt, bekommt kein neues Mitglied, das alte wird wieder aktiv.
- Mitarbeiter:innen tragen Termine zwischen 8 und 17 Uhr ein.
- Farbe und Schrift wählt jede Person selbst, weil die Mitarbeiter:innen Verschiedenes wollten. Standard sind Türkis und Inter.
- Der Chat „Nachrichten“ ist nur für Mitarbeiter:innen, mit Team-Chats und Direktnachrichten. `/` fügt einen Termin ein, `\` ein Mitglied. Nachrichten werden nach 1 Jahr gelöscht. Gruppen legen alle an, und alle in der Gruppe dürfen Personen hinzufügen. Umbenennen und Personen entfernen dürfen nur, wer sie angelegt hat, und Admins. Wer neu dazukommt, sieht keine alten Nachrichten.
- Website für Kund:innen: alles auf einer Seite, ohne Konto. Ein Termin gilt erst nach dem Bestätigen über den Link in der E-Mail. Online ist sie noch nicht.
- Kennzahlen vergleichen mit dem Vorjahr nur bis zum selben Tag. Listen aus den Berichten und das Protokoll exportieren nur Admins. Ein Export des Protokolls ist dort ein einziger Eintrag ohne Mitglied.
- Die Mitgliederliste sortiert das Backend, nicht nach SVN. Die Sortierung steht nie in der Adresse.
- Datumsfelder haben einen kleinen Kalender, außer beim Geburtsdatum.
- Zusatzinfos zu einem Mitglied sind Notizen. Die neueste steht oben in der Akte.
- Auf die Sperrliste setzen und aufheben dürfen alle, immer von Hand. Aufgehobenes bleibt stehen. Beim Termin gibt es nur eine Warnung.
- Name und Geburtsdatum ändern nur Admins, außer über „Daten prüfen“.
- „Erschienen“ und „Nicht erschienen“ lassen sich ab dem Beginn eines Termins eintragen. Ab 3-mal „Nicht erschienen“ in 12 Monaten kommt ein Hinweis.
- Im Chat haben die Nachrichten möglichst viel Platz: am Computer lässt sich die Liste ausblenden, am Handy fehlt im offenen Chat die Tab-Leiste. Die randlose Variante wurde verworfen, sie wirkte überladen.
- Fehlen bei einem Mitglied Vorname oder Geburtsdatum oder sind sie unsicher, steht in der Akte der Hinweis „Daten prüfen“. Weg geht er nur über „Prüfen“, wenn alle drei Angaben eingetragen sind. „Stammdaten ändern“ lässt ihn stehen. Beim Anlegen bleiben Vorname und Geburtsdatum Pflicht.
- Eindeutig ist eine Mitgliedsnummer nur mit dem Jahr. Listen verwenden als `track` immer beides.
- Offene Beiträge zählen frühestens ab 2020 (`ERSTES_JAHR` in `beitraege.ts`, im Backend gleich).
- Bei einer Zahlung ist zuerst ein angefangenes Jahr vorausgewählt, dann das heurige, sonst das älteste offene.
- Geschlecht, „von uns erfahren“ und das Thema einer Beratung sind anfangs leer, damit nichts Falsches aus Versehen gespeichert wird. Nur das Thema ist Pflicht. Beim Termin bleibt der Jahresausgleich vorausgewählt, er kommt am häufigsten vor.
- „Vorige Woche übernehmen“ im Dienstplan füllt nur leere Tage und nie die Rezeption.
- Von der Notiz eines Termins zeigt die Übersicht nur ein Zeichen, nie den Text.
- Aufgaben löscht man nur in ihrem Fenster. Im Chat erscheint „Löschen“ erst beim Darüberfahren oder Antippen der eigenen Nachricht.
- Im Chat steht der Name bei mehreren Nachrichten derselben Person innerhalb von 5 Minuten nur einmal. An Handy und Tablet macht Enter eine neue Zeile.
- Am Handy zeigt die Mitgliederliste weder SVN noch Wohnort, damit mehr Personen auf den Bildschirm passen.
- Türkisch spricht alle mit „siz“ an, Knöpfe bleiben in der Kurzform („Kaydet“). Groß ist nur das erste Wort. Die Akte heißt „üye sayfası“.
- Den Block mit den großen Zahlen (Beratungen, Zahlungen, Notizen …) gibt es in der Akte nicht mehr, die Anzahl steht an den Reitern.
- In die Akte kommen PDF, Fotos und Word. Word wird heruntergeladen, nicht angezeigt. Der Antrag bleibt PDF oder Foto.

**Offen**

- Jahresbeitrag ab 2028, eine Erhöhung ist vorgesehen. Bis er feststeht, lässt sich nur bis 2027 zahlen (`STEHT_FEST_BIS`, im Backend gleich).
- Türkische Texte von jemandem mit sehr gutem Türkisch lesen lassen. Im Verein klären, ob „Takibat“ das richtige Wort ist.
- Den Chat auf einem echten Handy und iPad ausprobieren, vor allem mit offener Bildschirmtastatur.
- SMS an Kund:innen und für den Code beim Anmelden.
- Später möglich: wiederkehrende Aufgaben, Aufgaben direkt aus Akte oder Chat, Dateien anheften, Berichte nach Jahr und zum Drucken.
- Weitere Ideen für die Übersicht: wer heute im Dienst ist, Auslastung der Woche, nächste Schließtage.
- Den Zoom im Kalender auf einem echten iPad ausprobieren. In Safari am Mac geht er vermutlich nur über die Knöpfe.
- Seit der Überarbeitung der Oberfläche passen die Schulungsvideos nicht mehr überall: „Freie Zeiten“ heißt „Uhrzeit“, „Eintrag löschen“ im Dienstplan „Tag leeren“, „Personen“ im Chat „Gruppe ändern“, „Offen“ und „Meine“ bei den Aufgaben „Alle offenen“ und „Für mich“. Den Papierkorb in der Aufgabenliste und den Reiter „Umfrage“ gibt es nicht mehr. Skripte erst anpassen, wenn neu aufgenommen wird.
- Schulungsvideos mit Ton für die Mitarbeiter:innen, nur auf Deutsch: kurze Kapitel, daraus auch ein langes Video. Die Skripte liegen in `schulung/`, aufgenommen wird nur die Demo. Es spricht „Thorsten“ aus Piper (CC0). Alle zehn Kapitel und das Gesamtvideo sind aufgenommen, der Verein muss sie noch ansehen. Immer nur ein Kapitel auf einmal aufnehmen und am Netzteil, sonst ruckelt es.

**Backend**

- Das Frontend hat genug Funktionen. Neue kommen erst wieder dazu, wenn das Backend steht.
- Alles ist angeschlossen, aber nur mit der Build-Konfiguration `backend`, siehe README. Dort gibt es keine Beispieldaten.
- Das Backend hat ein eigenes, privates Repository. Nichts davon gehört hierher.
- Die öffentliche Seite auf GitHub Pages ist eine Demo und bleibt bei den Beispieldaten. Sie darf weder kaputtgehen noch echte Daten zeigen.
- Ein Link zu einem Dokument zeigt bei abgelaufener Anmeldung nur die Fehlerantwort des Servers.
- Noch nicht möglich: ein Dokument löschen. Der Status einer Beratung lässt sich nicht ändern.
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
- Dialoge verwenden `app-dialog-rahmen`. Er fragt vor dem Verwerfen, springt zum ersten Fehler und zeigt „Wird gespeichert …“ (`[speichert]`). Ein Mitglied wählt man überall mit `app-mitglied-suche`.
- Nach „Rückgängig“ bei einem Termin `TermineGeaendert.melde()` aufrufen, Seiten mit Terminen laden dann neu.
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
