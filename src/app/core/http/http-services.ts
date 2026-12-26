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
  Aufgabe,
  Berater,
  CaseStatus,
  Datei,
  DateiAngaben,
  Dienst,
  GeloeschteDatei,
  Gruppe,
  Leistung,
  Nachricht,
  NeueNachricht,
  NeueLeistung,
  NeueSperre,
  NeuerTermin,
  Sperre,
  Tagesplan,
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
  Stammdaten,
  Unterhaltung,
  Vereinsangaben,
  Verlaufsteil,
  Zugang,
  ZugangAenderung,
} from '../models';
import {
  AufgabenService,
  AuthService,
  DateienService,
  DienstplanService,
  Eintragsliste,
  ErledigteAufgaben,
  LeistungService,
  MemberListe,
  MemberService,
  MitgliedsZeile,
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
import { MemberFilter } from '../suche';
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

  login(benutzername: string, passwort: string): Observable<boolean> {
    const daten = { benutzername: benutzername.trim(), passwort };
    return this.http.post<Sitzung>('/api/anmeldung', daten, { context: selbst(401) }).pipe(
      map((sitzung) => {
        this._sitzung.set(sitzung);
        return true;
      }),
      catchError(() => of(false)),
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

  list(filter: MemberFilter, seite: number): Observable<MemberListe> {
    return this.http.post<MemberListe>(`${MITGLIEDER}/filtern`, { ...filter, seite });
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

  berater(ohneMeldung = false): Observable<Berater[]> {
    const optionen = ohneMeldung ? { context: leise() } : {};
    return this.http.get<Berater[]>('/api/berater', optionen);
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

  dokumentAdresse(key: string, id: string): string {
    return `${this.adresse(key)}/dokumente/${encodeURIComponent(id)}`;
  }

  addBeratung(key: string, beratung: NeueBeratung): Observable<MemberAkte> {
    return this.http.post<MemberAkte>(`${this.adresse(key)}/beratungen`, beratung);
  }

  setBeratungStatus(key: string, id: string, status: CaseStatus): Observable<MemberAkte> {
    return this.http.put<MemberAkte>(`${this.beratung(key, id)}/status`, { status });
  }

  addAnhang(key: string, beratungId: string, datei: File): Observable<MemberAkte> {
    const teile = new FormData();
    teile.append('datei', datei);
    return this.http.post<MemberAkte>(`${this.beratung(key, beratungId)}/anhang`, teile);
  }

  addEintrag(key: string, liste: Eintragsliste, text: string): Observable<MemberAkte> {
    return this.http.post<MemberAkte>(`${this.adresse(key)}/${liste}`, { text });
  }

  updateEintrag(
    key: string,
    liste: Eintragsliste,
    id: string,
    vorher: string,
    neu: string,
  ): Observable<MemberAkte> {
    return this.http.put<MemberAkte>(this.eintrag(key, liste, id), { vorher, neu });
  }

  removeEintrag(key: string, liste: Eintragsliste, id: string): Observable<MemberAkte> {
    return this.http.delete<MemberAkte>(this.eintrag(key, liste, id));
  }

  removeDokument(key: string, id: string): Observable<MemberAkte> {
    return this.http.delete<MemberAkte>(this.dokumentAdresse(key, id));
  }

  renameDokument(key: string, id: string, vorher: string, neu: string): Observable<MemberAkte> {
    return this.http.put<MemberAkte>(this.dokumentAdresse(key, id), { vorher, neu });
  }

  addPayment(key: string, zahlung: Payment): Observable<MemberAkte> {
    return this.http.post<MemberAkte>(`${this.adresse(key)}/zahlungen`, zahlung);
  }

  setStatus(key: string, status: MemberStatus): Observable<MemberAkte> {
    return this.http.put<MemberAkte>(`${this.adresse(key)}/status`, { status });
  }

  updateStammdaten(key: string, vorher: Stammdaten, neu: Stammdaten): Observable<MemberAkte> {
    const geaendert = (Object.keys(neu) as (keyof Stammdaten)[])
      .filter((feld) => neu[feld] !== vorher[feld])
      .map((feld) => [feld, { vorher: vorher[feld], neu: neu[feld] }]);
    // Ohne Änderung gibt es nichts zu speichern, nur den aktuellen Stand zu holen.
    if (!geaendert.length) return this.http.get<MemberAkte>(this.adresse(key));
    const aenderungen = Object.fromEntries(geaendert);
    return this.http.patch<MemberAkte>(`${this.adresse(key)}/stammdaten`, aenderungen);
  }

  remove(key: string): Observable<void> {
    return this.http.delete<void>(this.adresse(key));
  }

  private adresse(key: string): string {
    return `${MITGLIEDER}/${encodeURIComponent(key)}`;
  }

  private beratung(key: string, id: string): string {
    return `${this.adresse(key)}/beratungen/${encodeURIComponent(id)}`;
  }

  private eintrag(key: string, liste: Eintragsliste, id: string): string {
    return `${this.adresse(key)}/${liste}/${encodeURIComponent(id)}`;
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
const wieGesendet = ({ id, berater, status, ...felder }: Termin): NeuerTermin => felder;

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
}

@Injectable()
export class HttpStatsService extends StatsService {
  private readonly http = inject(HttpClient);

  overview(): Observable<Statistik> {
    return this.http.get<Statistik>('/api/uebersicht');
  }
}

const UNTERHALTUNGEN = '/api/unterhaltungen';

@Injectable()
export class HttpNachrichtenService extends NachrichtenService {
  private readonly http = inject(HttpClient);

  unterhaltungen(): Observable<Unterhaltung[]> {
    return this.http.get<Unterhaltung[]>(UNTERHALTUNGEN, { context: leise() });
  }

  nachrichten(unterhaltungId: string, anzahl: number): Observable<Verlaufsteil> {
    const adresse = `${this.adresse(unterhaltungId)}/nachrichten/laden`;
    return this.http.post<Verlaufsteil>(adresse, { anzahl }, { context: leise() });
  }

  /** Ohne Meldung: Die zeigt NachrichtenStand und hebt dabei den Text auf. */
  senden(unterhaltungId: string, neu: NeueNachricht): Observable<Nachricht> {
    const adresse = `${this.adresse(unterhaltungId)}/nachrichten`;
    return this.http.post<Nachricht>(adresse, neu, { context: leise() });
  }

  gelesen(unterhaltungId: string, nachrichtId: string): Observable<void> {
    const adresse = `${this.adresse(unterhaltungId)}/gelesen`;
    return this.http.put<void>(adresse, { nachrichtId }, { context: leise() });
  }

  beginnen(personenIds: string[], name: string): Observable<Unterhaltung> {
    return this.http.post<Unterhaltung>(UNTERHALTUNGEN, { personenIds, name });
  }

  gruppeAendern(
    id: string,
    vorher: Gruppe,
    neu: Gruppe,
    freigeben: boolean,
  ): Observable<Unterhaltung> {
    return this.http.put<Unterhaltung>(this.adresse(id), { vorher, neu, freigeben });
  }

  verlassen(id: string): Observable<void> {
    return this.http.delete<void>(`${this.adresse(id)}/teilnahme`);
  }

  loeschen(unterhaltungId: string, nachrichtId: string): Observable<void> {
    const adresse = `${this.adresse(unterhaltungId)}/nachrichten`;
    return this.http.delete<void>(`${adresse}/${encodeURIComponent(nachrichtId)}`);
  }

  private adresse(id: string): string {
    return `${UNTERHALTUNGEN}/${encodeURIComponent(id)}`;
  }
}

const BERICHTE = '/api/berichte';

@Injectable()
export class HttpReportService extends ReportService {
  private readonly http = inject(HttpClient);

  members(von: string, bis: string): Observable<MitgliedsZeile[]> {
    return this.http.post<MitgliedsZeile[]>(`${BERICHTE}/mitglieder`, { von, bis });
  }

  payments(von: string, bis: string): Observable<ZahlungsZeile[]> {
    return this.http.post<ZahlungsZeile[]>(`${BERICHTE}/zahlungen`, { von, bis });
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
