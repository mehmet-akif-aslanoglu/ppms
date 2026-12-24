# PPMS – Mitgliederverwaltung des Vereins Perspektive

Das Frontend der internen Mitgliederverwaltung: Mitglieder suchen, Termine im Kalender planen, den Dienstplan führen, Leistungen verwalten, sich im Team Nachrichten schreiben, Beratungen und Zahlungen erfassen, Mitglieder anlegen, Antrag drucken und Berichte exportieren. Alles auf Deutsch und Türkisch.

Gebaut mit Angular, eigenem CSS und `@angular/cdk` für Dialoge und Menüs. **Ein Backend gibt es noch nicht:** Alle Daten sind erfunden und liegen nur im Speicher.

## Starten

Voraussetzung ist Node.js ab Version 24.15 (oder 22.22.3).

```bash
npm install
npm start
```

Danach http://localhost:4200 öffnen. Der Demo-Zugang ist schon eingetragen: `defne.duru` / `demo1234`.

| Befehl | Wofür |
|---|---|
| `npm start` | Entwicklungsserver, lädt bei Änderungen neu |
| `npm test -- --watch=false` | alle Unit-Tests einmal ausführen |
| `npm run build` | fertige Dateien in `dist/perspektive-frontend/browser` |

Zum Hosten den Inhalt von `dist/perspektive-frontend/browser` hochladen, und zwar ins Hauptverzeichnis einer Domain oder Subdomain. Unbekannte Adressen müssen `index.html` liefern, sonst funktionieren direkte Links wie `/mitglieder/2019-200716` nicht. Für GitHub Pages erledigt das der Workflow `.github/workflows/deploy.yml`, der nach jedem Push auf `main` testet, baut und veröffentlicht. Für Netlify erledigt das `public/_redirects`, für Apache `public/.htaccess`. Suchmaschinen sind über `src/index.html` ausgeschlossen.

## Gut zu wissen

- **Nach dem Neuladen der Seite ist alles wieder wie am Anfang.** Im Browser gespeichert (localStorage) werden nur die Demo-Sitzung, die Sprache und die gewählte Darstellung (Farbe und Schrift).
- Der Demo-Login ist **keine echte Anmeldung** und schützt nichts.
- Als „heute“ gilt fest der 10.12.2026. Die Uhrzeit ist fest 10:30. Beides kommt nur aus `src/app/core/heute.ts`.
- Öffnungszeiten: Dienstag bis Freitag 9 bis 13 Uhr, Samstag 10 bis 15 Uhr. Nur in dieser Zeit sollen Kund:innen später selbst buchen können. Mitarbeiter:innen können Termine auch außerhalb eintragen, an jedem Wochentag von 8 bis 17 Uhr (dieser Rahmen ist angenommen). Montag und Sonntag erscheinen in der Woche nur, wenn dort ein Termin geplant ist. Der Kalender tönt diese Zeiten leicht, der Termin-Dialog weist darauf hin. Alles dazu steht in `src/app/core/termine.ts`, auch die möglichen Dauern.
- Tag und Woche lassen sich im Kalender vergrößern: mit zwei Fingern, mit Strg und Mausrad oder mit den Knöpfen links oben im Raster. Am Handy steht dort stattdessen eine Liste.
- Im Kalender öffnet „PDF“ den Druckdialog des Browsers, dort „Als PDF speichern“ wählen. Gedruckt wird der angezeigte Zeitraum. Telefonnummern stehen nur bei Nichtmitgliedern dabei.
- Auch der Dienstplan hat einen Knopf „PDF“. Gedruckt wird die gezeigte Woche. Noch nicht gespeicherte Tage sind auf dem Blatt so gekennzeichnet.
- „Neues Mitglied“ und „Neuer Termin“ stehen auf jeder Seite oben rechts, am Handy als Symbole. Knöpfe, die nur zu einer Seite gehören, stehen dort neben der Überschrift. In der Akte ist das Mitglied beim neuen Termin schon eingetragen.
- Unter „Darstellung“ im Seitenmenü wählt jede Person Farbe (Türkis, Kräftig, Grau) und Schrift (Inter, Nunito, Source Sans, Atkinson) für ihr Gerät. Standard sind Türkis und Inter. Gedruckt wird immer mit diesem Standard.
- Im Dienstplan steht, wer an welchem Tag da ist und wann es keine Termine gibt (Feiertag, Betriebsurlaub, einzelne Stunden). Feiertage werden nicht automatisch eingetragen. Änderungen an der Anwesenheit gelten erst nach „Änderungen speichern“. Mit ungespeicherten Änderungen lässt sich die Seite nicht verlassen.
- Termine sind normalerweise „Allgemein“, also ohne feste Berater:in. Alle können jede Leistung übernehmen, deshalb sind so viele Termine gleichzeitig möglich, wie laut Dienstplan Personen da sind. Ist für einen Tag nichts eingetragen, gelten alle als anwesend.
- „Nachrichten“ ist ein Chat nur zwischen Mitarbeiter:innen, mit „Alle“, Gruppen und Direktnachrichten. `/` fügt einen Termin ein, `\` ein Mitglied. Beides lässt sich in der Nachricht anklicken und zeigt immer den aktuellen Stand. Nachrichten verschwinden nach einem Jahr. In der Demo antwortet niemand.
- SMS und Online-Buchung gibt es noch nicht. Beim Absagen wird niemand automatisch benachrichtigt.
- Die Übersicht zeigt die Zahlen für alle 8.742 Mitglieder. Im Speicher liegen 25 davon als Beispiele, nur diese stehen in der Liste und im CSV-Export.

## FastAPI-Backend anschließen

Die Seiten kennen nur die acht abstrakten Klassen in **`src/app/core/services.ts`**: `AuthService`, `MemberService`, `LeistungService`, `DienstplanService`, `TerminService`, `NachrichtenService`, `StatsService` und `ReportService`. Was dahinter steckt, entscheidet eine einzige Zeile in **`src/app/app.config.ts`**. An den Seiten selbst muss nichts geändert werden.

1. Eine HTTP-Umsetzung schreiben, zum Beispiel in `src/app/core/http/http-services.ts`:

   ```ts
   import { HttpClient, provideHttpClient } from '@angular/common/http';
   import { EnvironmentProviders, Injectable, inject, makeEnvironmentProviders } from '@angular/core';
   import { Observable } from 'rxjs';
   import { MemberListe, MemberService } from '../services';
   import { MemberFilter } from '../suche';

   @Injectable()
   export class HttpMemberService extends MemberService {
     private readonly http = inject(HttpClient);

     list(filter: MemberFilter): Observable<MemberListe> {
       return this.http.get<MemberListe>('/api/mitglieder', { params: { ...filter } });
     }

     // … und genauso die übrigen Methoden aus services.ts
   }

   export const provideHttpServices = (): EnvironmentProviders =>
     makeEnvironmentProviders([
       provideHttpClient(),
       { provide: MemberService, useClass: HttpMemberService },
       // … und genauso AuthService, LeistungService, DienstplanService, TerminService, NachrichtenService, StatsService und ReportService
     ]);
   ```

2. In `src/app/app.config.ts` die Zeile `provideMockServices()` durch `provideHttpServices()` ersetzen. Der Ordner `src/app/core/mock` wird dann nicht mehr gebraucht.
3. In `src/app/core/heute.ts` das echte Datum und die echte Uhrzeit verwenden, die passenden Zeilen stehen dort im Kommentar.
4. Die Demo-Angaben entfernen: Benutzername, Passwort und Hinweis in `src/app/pages/login/login.ts`, die Person „Test Muster“ in `src/app/pages/neues-mitglied/neues-mitglied.ts`.
5. Beim Entwickeln `/api` an FastAPI weiterleiten: `proxy.conf.json` mit `{ "/api": { "target": "http://localhost:8000" } }` anlegen und mit `npm start -- --proxy-config proxy.conf.json` starten.

Darauf muss das Backend achten:

- **Zugriffsschutz:** Der Guard in `src/app/core/auth.guard.ts` blendet Seiten nur aus. Jede Anfrage muss der Server selbst prüfen.
- **Mitgliedsnummer:** `nextNumber()` ist nur für die Vorschau. Die endgültige Nummer vergibt der Server in `create()`, sonst gibt es doppelte Nummern, wenn zwei Personen gleichzeitig anlegen.
- **Termine:** `berater: null` heißt „Allgemein“. Ob noch jemand frei ist, muss der Server beim Speichern selbst prüfen (Regel: `istFrei()` in `src/app/core/termine.ts`) und sonst `null` liefern. Der Dialog zeigt zwar nur freie Zeiten, aber zwei Personen können gleichzeitig speichern. Wird ein Mitglied gelöscht, müssen auch seine Termine gelöscht werden.
- **Öffnungszeiten:** Die spätere Online-Buchung darf nur Termine annehmen, die von Anfang bis Ende in `oeffnungszeit()` liegen (Regel: `inOeffnungszeit()` in `src/app/core/termine.ts`). Mitarbeiter:innen dürfen darüber hinausgehen. Der Server muss deshalb prüfen, wer bucht.
- **Nachrichten:** Der Server prüft bei jeder Anfrage, ob die Person bei der Unterhaltung dabei ist, und setzt Absender:in, Datum und Uhrzeit selbst. Im Text steht für jeden Verweis das Zeichen U+FFFC, die Verweise kommen getrennt davon und enthalten nur die id. Name und Termin setzt der Server beim Laden ein und liefert `null`, wenn es sie nicht mehr gibt. Erlaubt sind 4.000 Zeichen und 40 im Namen einer Gruppe. Nachrichten, die älter als ein Jahr sind, muss er wirklich löschen. Die Seite fragt alle 30 Sekunden nach neuen.
- **Datum:** Alle Datumswerte sind Texte im Format `TT.MM.JJJJ`. Liefert die API ein anderes Format, wird es in der HTTP-Umsetzung umgerechnet.
- **Nach dem Speichern** kommt immer die ganze aktualisierte Akte zurück, damit Tabs, Marken und Zahlen sofort stimmen.
- **Unterschriebener Antrag:** `create()` bekommt die Datei in `antragDatei`. Größe und Dateityp muss auch der Server prüfen.
- **Fehlgeschlagene Anfragen:** Die Beispieldaten können nicht ausfallen, deshalb gibt es dafür noch keine Meldung in der Oberfläche. Sie gehört beim Anschließen dazu. Ausnahme: Schlägt das Speichern der Anwesenheit im Dienstplan fehl, steht das schon jetzt dort.

## Aufbau

```text
public/                Logo und Favicon
src/schriften.css      die Schriftdateien aus den npm-Paketen
src/styles.css         Farben und ihre Varianten als CSS-Variablen, Knöpfe, Felder, Tabellen, Druck
src/app/
  core/                Daten und Regeln ohne Oberfläche
    services.ts        die Schnittstelle zu den Daten
    mock/              Beispieldaten und ihre Umsetzung im Speicher
    models.ts          Typen und Auswahllisten
    heute.ts           das heutige Datum und die Uhrzeit
    svn.ts, suche.ts, csv.ts, datum.ts, zahlen.ts, beitraege.ts, antrag.ts, termine.ts, nachrichten.ts
  i18n/                Deutsch und Türkisch
  layout/              Seitenmenü, Tab-Leiste am Handy, obere Leiste, Mitgliedersuche (Strg+K)
  pages/               login, uebersicht, kalender, dienstplan, leistungen, nachrichten, mitglieder, mitglied, neues-mitglied, berichte
  shared/              Bausteine, die mehrere Seiten verwenden
```

## Texte und Übersetzungen

- **Einzelne Wörter und feste Texte** stehen auf Deutsch im Code: `{{ 'Speichern' | t }}`. Die türkische Fassung kommt in `src/app/i18n/tr.ts`.
- **Sätze mit Zahlen oder Datum** stehen immer als ganzer Satz mit Platzhaltern in `src/app/i18n/saetze.ts`, weil die Wortstellung im Türkischen anders ist: `{{ 'anzahlInJahr' | satz: { n: 4, jahr: 2026 } }}`.
- Gespeicherte Werte wie Thema, Art und Status bleiben intern deutsch, übersetzt wird nur die Anzeige.
