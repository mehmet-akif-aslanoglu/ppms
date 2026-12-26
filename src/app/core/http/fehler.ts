import {
  HttpContext,
  HttpContextToken,
  HttpErrorResponse,
  HttpEvent,
  HttpInterceptorFn,
} from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { EMPTY, Observable, catchError, switchMap, throwError } from 'rxjs';
import { MeldungService } from '../../shared/meldung';
import { AuthService } from '../services';
import { Neuanmeldung } from './anmeldung-abgelaufen';

/** Status-Codes, um die sich der Aufrufer selbst kümmert. */
const SELBST = new HttpContextToken<number[]>(() => []);
export const selbst = (...status: number[]): HttpContext => new HttpContext().set(SELBST, status);

/** Für Anfragen, die niemand ausgelöst hat: Scheitern sie, erscheint keine Meldung. */
const LEISE = new HttpContextToken<boolean>(() => false);
export const leise = (): HttpContext => new HttpContext().set(LEISE, true);

const NICHT_ERREICHBAR = 'Der Server ist nicht erreichbar. Bitte später noch einmal versuchen.';
const UNBEKANNT = 'Das hat nicht geklappt. Bitte noch einmal versuchen.';

/** Der Text zum `code` des Servers. Seine `meldung` ist nur für die Entwicklung. */
const TEXTE: Record<string, string> = {
  zu_viele_versuche: 'Zu viele Versuche. Bitte in 15 Minuten noch einmal versuchen.',
  keine_berechtigung: 'Dafür hast du keine Berechtigung.',
  nicht_gefunden: 'Das gibt es nicht mehr.',
  inzwischen_geaendert:
    'Jemand hat das inzwischen geändert. Bitte abbrechen und noch einmal bearbeiten.',
  jahr_schon_bezahlt: 'Dieses Beitragsjahr ist schon bezahlt.',
  zahlung_doppelt: 'Genau diese Zahlung ist schon eingetragen.',
  svn_vergeben: 'Diese SVN hat schon ein anderes Mitglied.',
  benutzername_vergeben: 'Diesen Benutzernamen gibt es schon.',
  email_vergeben: 'Diese E-Mail-Adresse hat schon jemand anderer.',
  name_vergeben: 'Diesen Namen gibt es hier schon',
  letzter_admin: 'Es muss mindestens ein aktiver Admin bleiben.',
  passwort_falsch: 'Das bisherige Passwort stimmt nicht.',
  anfrage_zu_gross: 'Das ist zu viel auf einmal. Bitte etwas kürzen.',
  datei_zu_gross: 'Die Datei ist größer als 10 MB',
  datei_typ: 'Diese Art Datei ist nicht erlaubt',
  ungueltig: 'Bitte die Eingaben prüfen.',
  serverfehler: 'Am Server ist ein Fehler passiert. Bitte noch einmal versuchen.',
};

/** Der Text zu einer fehlgeschlagenen Anfrage. */
export function fehlerText({ error }: HttpErrorResponse): string {
  const code: unknown = error?.code;
  return typeof code === 'string' ? (TEXTE[code] ?? UNBEKANNT) : NICHT_ERREICHBAR;
}

/**
 * Die eine Stelle für fehlgeschlagene Anfragen: Sie zeigt die Meldung, das Observable endet dann
 * ohne Wert. So reißt ein Ausfall keine Suche ab.
 *
 * Ist die Anmeldung abgelaufen, wartet die Anfrage, bis man sich neu angemeldet hat, und wird dann
 * noch genau einmal geschickt.
 */
export const fehlerInterceptor: HttpInterceptorFn = (original, weiter) => {
  const meldung = inject(MeldungService);
  const neuanmeldung = inject(Neuanmeldung);
  const injector = inject(Injector);

  // Alle Tabs teilen sich das Cookie. Der Server lehnt ab, wenn es inzwischen jemand anderem gehört,
  // auch wenn die Anfrage nach dem neuen Anmelden noch einmal geschickt wird.
  const person = injector.get(AuthService).sitzung();
  const anfrage = person ? original.clone({ setHeaders: { 'X-Person': person.id } }) : original;

  const schicke = (wiederholt: boolean): Observable<HttpEvent<unknown>> => {
    const stand = neuanmeldung.stand;
    return weiter(anfrage).pipe(
      catchError((fehler: HttpErrorResponse) => {
        if (anfrage.context.get(SELBST).includes(fehler.status)) return throwError(() => fehler);
        const code: unknown = fehler.error?.code;

        if (code !== 'nicht_angemeldet') {
          if (!anfrage.context.get(LEISE)) meldung.zeige(fehlerText(fehler), 'hinweis');
          return EMPTY;
        }
        // Schon abgemeldet oder jemand anderer angemeldet: Die Anfrage geht niemanden mehr etwas an.
        const jetzt = injector.get(AuthService).sitzung();
        if (!jetzt || jetzt.id !== person?.id) return EMPTY;

        // Vielleicht hat man sich seit dem Absenden schon neu angemeldet.
        const schonNeu = stand !== neuanmeldung.stand;
        if (!wiederholt) {
          return schonNeu
            ? schicke(true)
            : neuanmeldung.warte().pipe(switchMap(() => schicke(true)));
        }
        // Kein drittes Mal, sonst ginge das endlos so weiter.
        if (!schonNeu) neuanmeldung.warte();
        meldung.zeige(UNBEKANNT, 'hinweis');
        return EMPTY;
      }),
    );
  };
  return schicke(false);
};
