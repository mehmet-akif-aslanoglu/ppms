/** Die Adressen unter „Online-Buchung“ in der Schnittstelle zum Backend. Ohne Anmeldung. */
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, timeout } from 'rxjs';
import { Sprache } from '../../../src/app/i18n/saetze';

export interface Leistung {
  id: string;
  name: string;
  gruppe: string;
  dauer: number;
}

/** Ein Tag mit den freien Anfangszeiten. */
export interface Tag {
  datum: string;
  zeiten: string[];
}

export interface Anfrage {
  leistungId: string;
  datum: string;
  von: string;
  name: string;
  telefon: string;
  email: string;
  nachricht: string;
  sprache: Sprache;
  datenschutz: boolean;
}

export interface Termin {
  datum: string;
  von: string;
  dauer: number;
  leistung: string;
  status: 'Offen' | 'Geplant' | 'Abgesagt';
}

/** So lange wartet die Seite auf eine Antwort. */
const WARTEN = 30_000;

@Injectable({ providedIn: 'root' })
export class Buchung {
  private readonly http = inject(HttpClient);

  leistungen(): Observable<Leistung[]> {
    return this.http.get<Leistung[]>('/api/buchung/leistungen').pipe(timeout(WARTEN));
  }

  zeiten(leistungId: string, von: string, bis: string): Observable<Tag[]> {
    return this.schicke<Tag[]>('/zeiten', { leistungId, von, bis });
  }

  /** null, wenn die Zeit vergeben ist. */
  buchen(anfrage: Anfrage): Observable<{ an: string } | null> {
    return this.schicke('', anfrage);
  }

  /** null, wenn die Zeit inzwischen vergeben ist. */
  bestaetigen(token: string): Observable<Termin | null> {
    return this.schicke('/bestaetigen', { token });
  }

  ansehen(token: string): Observable<Termin> {
    return this.schicke('/ansehen', { token });
  }

  absagen(token: string): Observable<Termin> {
    return this.schicke('/absagen', { token });
  }

  private schicke<T>(adresse: string, inhalt: object): Observable<T> {
    return this.http.post<T>(`/api/buchung${adresse}`, inhalt).pipe(timeout(WARTEN));
  }
}

const NICHT_ERREICHBAR = 'Der Server ist nicht erreichbar. Bitte später noch einmal versuchen.';

const TEXTE: Record<string, string> = {
  buchung_aus: 'Die Online-Buchung ist derzeit nicht möglich. Bitte im Verein nachfragen.',
  // Abgelaufen, oder der Verein hat den Termin übernommen.
  link_ungueltig: 'Dieser Link gilt nicht mehr. Bitte neu buchen oder im Verein melden.',
  zu_viele_versuche: 'Zu viele Versuche. Bitte später noch einmal versuchen.',
  mail_fehlgeschlagen:
    'Die E-Mail ließ sich nicht verschicken. Bitte in ein paar Minuten noch einmal versuchen.',
  ungueltig: 'Bitte die Eingaben prüfen.',
};

/** Derselbe Code heißt je nach Schritt etwas anderes. */
const BEIM: Record<'buchen' | 'bestaetigen', Record<string, string>> = {
  buchen: {
    zu_viele_versuche:
      'Gerade geht keine weitere Buchung. Bitte später noch einmal versuchen oder im Verein melden.',
  },
  bestaetigen: { zu_viele_versuche: 'Es gibt schon 2 kommende Termine.' },
};

/** Der `code` des Servers, oder '', wenn er gar nicht geantwortet hat. */
export const fehlercode = (fehler: unknown): string => {
  const code: unknown = fehler instanceof HttpErrorResponse ? fehler.error?.code : null;
  return typeof code === 'string' ? code : '';
};

export const fehlertext = (code: string, bei?: keyof typeof BEIM): string =>
  code
    ? ((bei && BEIM[bei][code]) ??
      TEXTE[code] ??
      'Das hat nicht geklappt. Bitte noch einmal versuchen.')
    : NICHT_ERREICHBAR;
