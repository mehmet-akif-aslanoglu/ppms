# PPMS – Mitgliederverwaltung des Vereins Perspektive

Das Frontend der internen Mitgliederverwaltung: Mitglieder suchen, Beratungen und Zahlungen erfassen, Mitglieder anlegen, Antrag drucken und Berichte exportieren. Alles auf Deutsch und Türkisch.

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

- **Nach dem Neuladen der Seite ist alles wieder wie am Anfang.** Im Browser gespeichert (localStorage) werden nur die Demo-Sitzung und die Sprache.
- Der Demo-Login ist **keine echte Anmeldung** und schützt nichts.
- Als „heute“ gilt fest der 10.12.2026. Das Datum kommt nur aus `src/app/core/heute.ts`.
- Die Übersicht zeigt die Zahlen für alle 8.742 Mitglieder. Im Speicher liegen 25 davon als Beispiele, nur diese stehen in der Liste und im CSV-Export.

## FastAPI-Backend anschließen

Die Seiten kennen nur die vier abstrakten Klassen in **`src/app/core/services.ts`**: `AuthService`, `MemberService`, `StatsService` und `ReportService`. Was dahinter steckt, entscheidet eine einzige Zeile in **`src/app/app.config.ts`**. An den Seiten selbst muss nichts geändert werden.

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
       // … und genauso AuthService, StatsService und ReportService
     ]);
   ```

2. In `src/app/app.config.ts` die Zeile `provideMockServices()` durch `provideHttpServices()` ersetzen. Der Ordner `src/app/core/mock` wird dann nicht mehr gebraucht.
3. In `src/app/core/heute.ts` das echte Datum verwenden, die passende Zeile steht dort im Kommentar.
4. Die Demo-Angaben entfernen: Benutzername, Passwort und Hinweis in `src/app/pages/login/login.ts`, die Person „Test Muster“ in `src/app/pages/neues-mitglied/neues-mitglied.ts`.
5. Beim Entwickeln `/api` an FastAPI weiterleiten: `proxy.conf.json` mit `{ "/api": { "target": "http://localhost:8000" } }` anlegen und mit `npm start -- --proxy-config proxy.conf.json` starten.

Darauf muss das Backend achten:

- **Zugriffsschutz:** Der Guard in `src/app/core/auth.guard.ts` blendet Seiten nur aus. Jede Anfrage muss der Server selbst prüfen.
- **Mitgliedsnummer:** `nextNumber()` ist nur für die Vorschau. Die endgültige Nummer vergibt der Server in `create()`, sonst gibt es doppelte Nummern, wenn zwei Personen gleichzeitig anlegen.
- **Datum:** Alle Datumswerte sind Texte im Format `TT.MM.JJJJ`. Liefert die API ein anderes Format, wird es in der HTTP-Umsetzung umgerechnet.
- **Nach dem Speichern** kommt immer die ganze aktualisierte Akte zurück, damit Tabs, Marken und Zahlen sofort stimmen.
- **Unterschriebener Antrag:** `create()` bekommt die Datei in `antragDatei`. Größe und Dateityp muss auch der Server prüfen.
- **Fehlgeschlagene Anfragen:** Die Beispieldaten können nicht ausfallen, deshalb gibt es dafür noch keine Meldung in der Oberfläche. Sie gehört beim Anschließen dazu.

## Aufbau

```text
public/                Logo und Favicon
src/styles.css         Farben als CSS-Variablen, Schrift, Knöpfe, Felder, Tabellen, Druck
src/app/
  core/                Daten und Regeln ohne Oberfläche
    services.ts        die Schnittstelle zu den Daten
    mock/              Beispieldaten und ihre Umsetzung im Speicher
    models.ts          Typen und Auswahllisten
    heute.ts           das heutige Datum
    svn.ts, suche.ts, csv.ts, datum.ts, zahlen.ts, beitraege.ts, antrag.ts
  i18n/                Deutsch und Türkisch
  layout/              Seitenmenü, Tab-Leiste am Handy, obere Leiste, Mitgliedersuche (Strg+K)
  pages/               login, uebersicht, mitglieder, mitglied, neues-mitglied, berichte
  shared/              Bausteine, die mehrere Seiten verwenden
```

## Texte und Übersetzungen

- **Einzelne Wörter und feste Texte** stehen auf Deutsch im Code: `{{ 'Speichern' | t }}`. Die türkische Fassung kommt in `src/app/i18n/tr.ts`.
- **Sätze mit Zahlen oder Datum** stehen immer als ganzer Satz mit Platzhaltern in `src/app/i18n/saetze.ts`, weil die Wortstellung im Türkischen anders ist: `{{ 'anzahlInJahr' | satz: { n: 4, jahr: 2026 } }}`.
- Gespeicherte Werte wie Thema, Art und Status bleiben intern deutsch, übersetzt wird nur die Anzeige.
