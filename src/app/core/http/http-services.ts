import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  EnvironmentProviders,
  Injectable,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
  signal,
} from '@angular/core';
import { Observable, catchError, map, of, tap, throwError } from 'rxjs';
import {
  Anwesenheit,
  Aufgabe,
  Datei,
  DateiAngaben,
  Dienst,
  GeloeschteDatei,
  GruppenAngaben,
  Leistung,
  NeueLeistung,
  Nachricht,
  Nachrichtenliste,
  NeueNachricht,
  Personenangaben,
  NeueSperre,
  NeuerTermin,
  Note,
  Sperre,
  Tagesplan,
  Teammitglied,
  Termin,
  Ordner,
  OrdnerAngaben,
  Member,
  MemberAkte,
  MemberStatus,
  NeueAufgabe,
  NeueBeratung,
  NeuerZugang,
  NeuesMitglied,
  Payment,
  ProtokollEintrag,
  StammdatenAenderung,
  Unterhaltung,
  Vereinsangaben,
  Zugang,
  ZugangAenderung,
} from '../models';
import {
  Anmeldung,
  AufgabenService,
  AuthService,
  CodeNoetig,
  DateienService,
  DienstplanService,
  ErledigteAufgaben,
  LeistungService,
  MemberListe,
  MemberService,
  MitgliedZeile,
  NachrichtenService,
  ProtokollListe,
  ProtokollService,
  ReportService,
  Sitzung,
  Statistik,
  StatsService,
  TerminService,
  VereinService,
  ZahlungsZeile,
  ZugangService,
} from '../services';
import { MemberFilter, Sortierung } from '../suche';
import { fehlerInterceptor, fehlerText, leise, selbst } from './fehler';

/** Alle Dienste über das Backend, siehe schnittstelle.md dort. */

@Injectable()
export class HttpAuthService extends AuthService {
  private readonly http = inject(HttpClient);
  private readonly _sitzung = signal<Sitzung | null>(null);
  readonly sitzung = this._sitzung.asReadonly();

  /** Holt beim Start die Sitzung zum Cookie, damit man nach dem Neuladen angemeldet bleibt. */
  laden(): Observable<unknown> {
    return this.http.get<Sitzung>('/api/sitzung', { context: selbst(401) }).pipe(
      tap((sitzung) => this._sitzung.set(sitzung)),
      catchError(() => of(null)), // Nicht angemeldet.
    );
  }

  login(benutzername: string, passwort: string): Observable<Anmeldung> {
    const daten = { benutzername: benutzername.trim(), passwort };
    return this.http
      .post<Sitzung | CodeNoetig>('/api/anmeldung', daten, { context: selbst(401) })
      .pipe(
        map((antwort): Anmeldung => {
          // 202: Erst mit dem Code beginnt die Sitzung.
          if ('vorgang' in antwort) return antwort;
          this._sitzung.set(antwort);
          return 'angemeldet';
        }),
        catchError(() => of('falsch' as const)),
      );
  }

  codeEinloesen(vorgang: string, code: string): Observable<'angemeldet' | 'falsch'> {
    const daten = { vorgang, code };
    return this.http.post<Sitzung>('/api/anmeldung/code', daten, { context: selbst(401) }).pipe(
      map((sitzung) => {
        this._sitzung.set(sitzung);
        return 'angemeldet' as const;
      }),
      catchError(() => of('falsch' as const)),
    );
  }

  logout(): Observable<void> {
    return this.http.delete<void>('/api/sitzung', { context: selbst(401) }).pipe(
      catchError(() => of(undefined)), // Die Sitzung gab es schon nicht mehr.
      tap(() => this.vergiss()),
    );
  }

  /** Wenn der Server die Sitzung beendet hat. */
  vergiss(): void {
    this._sitzung.set(null);
  }
}

const MITGLIEDER = '/api/mitglieder';

@Injectable()
export class HttpMemberService extends MemberService {
  private readonly http = inject(HttpClient);

  list(filter: MemberFilter, seite: number, sortierung?: Sortierung): Observable<MemberListe> {
    return this.http.post<MemberListe>(`${MITGLIEDER}/filtern`, {
      ...filter,
      seite,
      ...(sortierung && { sortierung: sortierung.feld, absteigend: sortierung.absteigend }),
    });
  }

  search(eingabe: string): Observable<Member[]> {
    return this.http.post<Member[]>(`${MITGLIEDER}/suchen`, { eingabe });
  }

  zuletztGeoeffnet(): Observable<Member[]> {
    return this.http.get<Member[]>(`${MITGLIEDER}/zuletzt`);
  }

  count(): Observable<number> {
    return this.http.get<{ anzahl: number }>(`${MITGLIEDER}/anzahl`).pipe(map((a) => a.anzahl));
  }

  get(key: string): Observable<MemberAkte | null> {
    return this.http
      .get<MemberAkte>(this.adresse(key), { context: selbst(404) })
      .pipe(catchError(() => of(null)));
  }

  berater(ohneMeldung = false): Observable<Teammitglied[]> {
    const optionen = ohneMeldung ? { context: leise() } : {};
    return this.http.get<Teammitglied[]>('/api/berater', optionen);
  }

  create(neu: NeuesMitglied): Observable<MemberAkte> {
    return this.http.post<MemberAkte>(MITGLIEDER, neu);
  }

  antragAblegen(key: string, unterschrieben: boolean, datei: File | null): Observable<MemberAkte> {
    const teile = new FormData();
    teile.append('unterschrieben', String(unterschrieben));
    if (datei) teile.append('antrag', datei);
    return this.http.post<MemberAkte>(`${this.adresse(key)}/antrag`, teile);
  }

  dokumentAblegen(key: string, datei: File): Observable<MemberAkte> {
    const teile = new FormData();
    teile.append('datei', datei);
    return this.http.post<MemberAkte>(`${this.adresse(key)}/dokumente`, teile);
  }

  dokumentAdresse(key: string, id: string): string {
    return `${this.adresse(key)}/dokumente/${encodeURIComponent(id)}`;
  }

  addBeratung(key: string, beratung: NeueBeratung): Observable<MemberAkte> {
    return this.http.post<MemberAkte>(`${this.adresse(key)}/beratungen`, beratung);
  }

  addPayment(key: string, zahlung: Payment): Observable<MemberAkte> {
    return this.http.post<MemberAkte>(`${this.adresse(key)}/zahlungen`, zahlung);
  }

  setStatus(key: string, status: MemberStatus): Observable<MemberAkte> {
    return this.http.put<MemberAkte>(`${this.adresse(key)}/status`, { status });
  }

  updateStammdaten(
    key: string,
    vorher: StammdatenAenderung,
    neu: StammdatenAenderung,
  ): Observable<MemberAkte> {
    const geaendert = (Object.keys(neu) as (keyof StammdatenAenderung)[])
      .filter((feld) => neu[feld] !== vorher[feld])
      .map((feld) => [feld, { vorher: vorher[feld], neu: neu[feld] }]);
    // Ohne Änderung gibt es nichts zu speichern, nur den aktuellen Stand zu holen.
    if (!geaendert.length) return this.http.get<MemberAkte>(this.adresse(key));
    const aenderungen = Object.fromEntries(geaendert);
    return this.http.patch<MemberAkte>(`${this.adresse(key)}/stammdaten`, aenderungen);
  }

  datenGeprueft(key: string, angaben: Personenangaben): Observable<MemberAkte> {
    return this.http.put<MemberAkte>(`${this.adresse(key)}/daten-geprueft`, angaben);
  }

  notizAnlegen(key: string, text: string): Observable<MemberAkte> {
    return this.http.post<MemberAkte>(`${this.adresse(key)}/notizen`, { text });
  }

  notizAendern(key: string, vorher: Note, text: string): Observable<MemberAkte> {
    const adresse = `${this.adresse(key)}/notizen/${encodeURIComponent(vorher.id)}`;
    return this.http.put<MemberAkte>(adresse, { vorher: vorher.text, neu: text });
  }

  notizLoeschen(key: string, id: string): Observable<MemberAkte> {
    return this.http.delete<MemberAkte>(`${this.adresse(key)}/notizen/${encodeURIComponent(id)}`);
  }

  sperren(key: string, grund: string): Observable<MemberAkte> {
    return this.http.post<MemberAkte>(`${this.adresse(key)}/sperrliste`, { text: grund });
  }

  sperreAufheben(key: string, id: string): Observable<MemberAkte> {
    const adresse = `${this.adresse(key)}/sperrliste/${encodeURIComponent(id)}/aufheben`;
    return this.http.post<MemberAkte>(adresse, null);
  }

  istGesperrt(key: string): Observable<boolean> {
    return this.http
      .get<{ gesperrt: boolean }>(`${this.adresse(key)}/gesperrt`)
      .pipe(map((antwort) => antwort.gesperrt));
  }

  remove(key: string): Observable<void> {
    return this.http.delete<void>(this.adresse(key));
  }

  private adresse(key: string): string {
    return `${MITGLIEDER}/${encodeURIComponent(key)}`;
  }
}

const ZUGAENGE = '/api/zugaenge';

@Injectable()
export class HttpZugangService extends ZugangService {
  private readonly http = inject(HttpClient);

  list(): Observable<Zugang[]> {
    return this.http.get<Zugang[]>(ZUGAENGE);
  }

  create(neu: NeuerZugang): Observable<Zugang> {
    return this.http.post<Zugang>(ZUGAENGE, neu);
  }

  update(id: string, aenderung: ZugangAenderung): Observable<Zugang> {
    return this.http.patch<Zugang>(`${ZUGAENGE}/${encodeURIComponent(id)}`, aenderung);
  }

  eigenesPasswortAendern(bisher: string, neu: string): Observable<void> {
    return this.http.put<void>('/api/sitzung/passwort', { bisher, neu });
  }
}

@Injectable()
export class HttpProtokollService extends ProtokollService {
  private readonly http = inject(HttpClient);

  list(nr: string, seite: number): Observable<ProtokollListe> {
    return this.http.post<ProtokollListe>('/api/protokoll/filtern', { nr, seite });
  }

  exportieren(von: string, bis: string): Observable<ProtokollEintrag[]> {
    return this.http.post<ProtokollEintrag[]>('/api/protokoll/exportieren', { von, bis });
  }
}

@Injectable()
export class HttpVereinService extends VereinService {
  private readonly http = inject(HttpClient);

  angaben(): Observable<Vereinsangaben> {
    return this.http.get<Vereinsangaben>('/api/verein');
  }
}

const AUFGABEN = '/api/aufgaben';

@Injectable()
export class HttpAufgabenService extends AufgabenService {
  private readonly http = inject(HttpClient);

  offene(ohneMeldung = false): Observable<Aufgabe[]> {
    return this.http.get<Aufgabe[]>(AUFGABEN, ohneMeldung ? { context: leise() } : {});
  }

  erledigte(seite: number): Observable<ErledigteAufgaben> {
    return this.http.post<ErledigteAufgaben>(`${AUFGABEN}/erledigte`, { seite });
  }

  create(neu: NeueAufgabe): Observable<Aufgabe> {
    return this.http.post<Aufgabe>(AUFGABEN, neu);
  }

  update(id: string, aufgabe: NeueAufgabe): Observable<Aufgabe> {
    return this.http.put<Aufgabe>(this.adresse(id), aufgabe);
  }

  erledigen(id: string, erledigt: boolean): Observable<Aufgabe> {
    return this.http.put<Aufgabe>(`${this.adresse(id)}/erledigt`, { erledigt });
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(this.adresse(id));
  }

  private adresse(id: string): string {
    return `${AUFGABEN}/${encodeURIComponent(id)}`;
  }
}

const DATEIEN = '/api/dateien';

@Injectable()
export class HttpDateienService extends DateienService {
  private readonly http = inject(HttpClient);

  ordner(): Observable<Ordner[]> {
    return this.http.get<Ordner[]>(`${DATEIEN}/ordner`);
  }

  ordnerAnlegen(neu: OrdnerAngaben): Observable<Ordner> {
    return this.http.post<Ordner>(`${DATEIEN}/ordner`, neu);
  }

  ordnerAendern(id: string, angaben: OrdnerAngaben): Observable<Ordner> {
    return this.http.put<Ordner>(`${DATEIEN}/ordner/${encodeURIComponent(id)}`, angaben);
  }

  ordnerLoeschen(id: string): Observable<void> {
    return this.http.delete<void>(`${DATEIEN}/ordner/${encodeURIComponent(id)}`);
  }

  dateien(ordnerId: string, suche: string): Observable<Datei[]> {
    return this.http.post<Datei[]>(`${DATEIEN}/filtern`, { ordnerId, suche });
  }

  hochladen(ordnerId: string, datei: File): Observable<Datei> {
    const teile = new FormData();
    teile.append('ordnerId', ordnerId);
    teile.append('datei', datei);
    // Nicht gefunden (der Ordner), zu groß, falsche Art: Der Grund steht dann neben dem Namen.
    return this.http
      .post<Datei>(DATEIEN, teile, { context: selbst(404, 413, 422) })
      .pipe(catchError((fehler) => throwError(() => new Error(fehlerText(fehler)))));
  }

  dateiAdresse(id: string): string {
    return this.adresse(id);
  }

  aendern(id: string, angaben: DateiAngaben): Observable<Datei> {
    return this.http.put<Datei>(this.adresse(id), angaben);
  }

  loeschen(id: string): Observable<void> {
    return this.http.delete<void>(this.adresse(id));
  }

  papierkorb(): Observable<GeloeschteDatei[]> {
    return this.http.get<GeloeschteDatei[]>(`${DATEIEN}/papierkorb`);
  }

  wiederherstellen(id: string): Observable<Datei> {
    const adresse = `${DATEIEN}/papierkorb/${encodeURIComponent(id)}/wiederherstellen`;
    return this.http.post<Datei>(adresse, {});
  }

  private adresse(id: string): string {
    return `${DATEIEN}/${encodeURIComponent(id)}`;
  }
}

const LEISTUNGEN = '/api/leistungen';

@Injectable()
export class HttpLeistungService extends LeistungService {
  private readonly http = inject(HttpClient);

  list(ohneMeldung = false): Observable<Leistung[]> {
    const optionen = ohneMeldung ? { context: leise() } : {};
    return this.http.get<Leistung[]>(LEISTUNGEN, optionen);
  }

  create(neu: NeueLeistung): Observable<Leistung> {
    return this.http.post<Leistung>(LEISTUNGEN, neu);
  }

  update({ id, ...vorher }: Leistung, neu: NeueLeistung): Observable<Leistung> {
    const adresse = `${LEISTUNGEN}/${encodeURIComponent(id)}`;
    return this.http.put<Leistung>(adresse, { vorher, neu });
  }
}

const SPERREN = '/api/sperren';

@Injectable()
export class HttpDienstplanService extends DienstplanService {
  private readonly http = inject(HttpClient);

  list(von: string, bis: string, ohneMeldung = false): Observable<Tagesplan[]> {
    const optionen = ohneMeldung ? { context: leise() } : {};
    return this.http.post<Tagesplan[]>('/api/dienstplan/filtern', { von, bis }, optionen);
  }

  setzeDienst(datum: string, vorher: Dienst | null, neu: Dienst | null): Observable<boolean> {
    const adresse = `/api/dienstplan/${encodeURIComponent(datum)}`;
    // 409: inzwischen geändert. 422: etwa eine angekreuzte Person, die inzwischen gesperrt ist.
    const context = selbst(409, 422);
    return this.http.put<void>(adresse, { vorher, neu }, { context }).pipe(
      map(() => true),
      catchError(() => of(false)),
    );
  }

  sperreAnlegen(neu: NeueSperre): Observable<Sperre> {
    return this.http.post<Sperre>(SPERREN, neu);
  }

  sperreAendern({ id, ...vorher }: Sperre, neu: NeueSperre): Observable<Sperre> {
    return this.http.put<Sperre>(`${SPERREN}/${encodeURIComponent(id)}`, { vorher, neu });
  }

  sperreLoeschen(id: string): Observable<void> {
    return this.http.delete<void>(`${SPERREN}/${encodeURIComponent(id)}`);
  }
}

const TERMINE = '/api/termine';

/** Die Felder, die man beim Speichern schickt. */
const wieGesendet = ({ id, berater, status, anwesenheit, ...felder }: Termin): NeuerTermin =>
  felder;

@Injectable()
export class HttpTerminService extends TerminService {
  private readonly http = inject(HttpClient);

  list(von: string, bis: string, mitAbgesagten = false, ohneMeldung = false): Observable<Termin[]> {
    const optionen = ohneMeldung ? { context: leise() } : {};
    return this.http.post<Termin[]>(`${TERMINE}/filtern`, { von, bis, mitAbgesagten }, optionen);
  }

  vonMitglied(key: string): Observable<Termin[]> {
    return this.http.get<Termin[]>(`${MITGLIEDER}/${encodeURIComponent(key)}/termine`);
  }

  create(neu: NeuerTermin): Observable<Termin | null> {
    return this.http.post<Termin | null>(TERMINE, neu);
  }

  update(alt: Termin, neu: NeuerTermin): Observable<Termin | null> {
    const adresse = `${TERMINE}/${encodeURIComponent(alt.id)}`;
    return this.http.put<Termin | null>(adresse, { vorher: wieGesendet(alt), neu });
  }

  absagen(alt: Termin): Observable<Termin | null> {
    const adresse = `${TERMINE}/${encodeURIComponent(alt.id)}/absagen`;
    const context = selbst(409);
    return this.http
      .post<Termin>(adresse, { vorher: wieGesendet(alt) }, { context })
      .pipe(catchError(() => of(null)));
  }

  setAnwesenheit(alt: Termin, anwesenheit: Anwesenheit | ''): Observable<Termin | null> {
    const adresse = `${TERMINE}/${encodeURIComponent(alt.id)}/anwesenheit`;
    const context = selbst(409);
    return this.http
      .put<Termin>(adresse, { vorher: wieGesendet(alt), anwesenheit }, { context })
      .pipe(catchError(() => of(null)));
  }
}

const NACHRICHTEN = '/api/nachrichten';
const UNTERHALTUNGEN = `${NACHRICHTEN}/unterhaltungen`;

@Injectable()
export class HttpNachrichtenService extends NachrichtenService {
  private readonly http = inject(HttpClient);

  unterhaltungen(ohneMeldung = false): Observable<Unterhaltung[]> {
    const optionen = ohneMeldung ? { context: leise() } : {};
    return this.http.get<Unterhaltung[]>(UNTERHALTUNGEN, optionen);
  }

  nachrichten(id: string, anzahl: number, ohneMeldung = false): Observable<Nachrichtenliste> {
    const optionen = ohneMeldung ? { context: leise() } : {};
    return this.http.post<Nachrichtenliste>(`${this.adresse(id)}/filtern`, { anzahl }, optionen);
  }

  senden(id: string, neu: NeueNachricht): Observable<Nachricht> {
    return this.http.post<Nachricht>(this.adresse(id), neu);
  }

  /** Geschieht von selbst, deshalb ohne Meldung. */
  gelesen(id: string, nachrichtId: string): Observable<void> {
    const adresse = `${this.adresse(id)}/gelesen`;
    return this.http.put<void>(adresse, { nachrichtId }, { context: leise() });
  }

  beginnen(personen: string[], name: string): Observable<Unterhaltung> {
    return this.http.post<Unterhaltung>(UNTERHALTUNGEN, { personen, name });
  }

  aendern(id: string, vorher: GruppenAngaben, neu: GruppenAngaben): Observable<Unterhaltung> {
    return this.http.put<Unterhaltung>(this.adresse(id), { vorher, neu });
  }

  loeschen(nachrichtId: string): Observable<void> {
    return this.http.delete<void>(`${NACHRICHTEN}/${encodeURIComponent(nachrichtId)}`);
  }

  private adresse(id: string): string {
    return `${UNTERHALTUNGEN}/${encodeURIComponent(id)}`;
  }
}

@Injectable()
export class HttpStatsService extends StatsService {
  private readonly http = inject(HttpClient);

  overview(): Observable<Statistik> {
    return this.http.get<Statistik>('/api/statistik');
  }
}

@Injectable()
export class HttpReportService extends ReportService {
  private readonly http = inject(HttpClient);

  members(von: string, bis: string): Observable<MitgliedZeile[]> {
    return this.http.post<MitgliedZeile[]>('/api/berichte/mitglieder', { von, bis });
  }

  payments(von: string, bis: string): Observable<ZahlungsZeile[]> {
    return this.http.post<ZahlungsZeile[]>('/api/berichte/zahlungen', { von, bis });
  }
}

export const provideHttpDienste = (): EnvironmentProviders =>
  makeEnvironmentProviders([
    provideHttpClient(withInterceptors([fehlerInterceptor])),
    { provide: AuthService, useClass: HttpAuthService },
    { provide: MemberService, useClass: HttpMemberService },
    { provide: ZugangService, useClass: HttpZugangService },
    { provide: ProtokollService, useClass: HttpProtokollService },
    { provide: AufgabenService, useClass: HttpAufgabenService },
    { provide: DateienService, useClass: HttpDateienService },
    { provide: VereinService, useClass: HttpVereinService },
    { provide: LeistungService, useClass: HttpLeistungService },
    { provide: DienstplanService, useClass: HttpDienstplanService },
    { provide: TerminService, useClass: HttpTerminService },
    { provide: NachrichtenService, useClass: HttpNachrichtenService },
    { provide: StatsService, useClass: HttpStatsService },
    { provide: ReportService, useClass: HttpReportService },
    provideAppInitializer(() => (inject(AuthService) as HttpAuthService).laden()),
  ]);
