# PPMS-Frontend

Mitgliederverwaltung des Vereins Perspektive in Wien. Aufbau, Befehle, Übersetzungen und der Weg zum Backend stehen im [README](README.md), bitte zuerst lesen. Hier stehen nur die Regeln, die beim Arbeiten gelten.

Antworten, Texte in der Oberfläche, Kommentare und Commit-Nachrichten sind auf Deutsch.

## Daten und Datenschutz

- **Dieses Repo ist öffentlich.** Keine echten Mitgliederdaten, Zugangsdaten oder internen Unterlagen ins Projekt, auch nicht in Tests, Kommentare oder Screenshots.
- Beispieldaten immer neu erfinden und nie aus Vorlagen oder Unterlagen des Vereins übernehmen. Erfundene SVN haben absichtlich eine falsche Prüfziffer, E-Mail-Adressen enden auf `example.com`. Tests prüfen das.
- Im `localStorage` liegen nur Demo-Sitzung und Sprache, alles andere nur im Speicher.
- Nichts von fremden Servern laden, auch keine Schriften (DSGVO). Nunito kommt aus `@fontsource/nunito`.

## Code

- Einfach und gut lesbar schreiben. Nichts einbauen, was nicht verlangt wurde.
- Kein Angular Material, kein Bootstrap, keine Chart-Bibliothek. Dialoge und Menüs kommen aus `@angular/cdk`, Icons aus `@lucide/angular`.
- Komponenten holen Daten nur über die Klassen in `src/app/core/services.ts`, nie direkt aus `core/mock`.
- „Heute“ kommt nur aus `src/app/core/heute.ts`, nie aus `new Date()`.
- Jeder sichtbare Text braucht auch eine türkische Fassung.

## Gestaltung

- Farben, Radien und Schatten nur über die CSS-Variablen in `src/styles.css`. Abstände im 4-px-Raster.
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
