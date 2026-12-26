import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Dialog } from '@angular/cdk/dialog';
import { provideRouter } from '@angular/router';
import { Observable, firstValueFrom, lastValueFrom, toArray } from 'rxjs';
import { MeldungService } from '../../shared/meldung';
import { Stammdaten } from '../models';
import {
  AuthService,
  DateienService,
  MemberService,
  ReportService,
  Sitzung,
  StatsService,
} from '../services';
import { NEU_LADEN } from './anmeldung-abgelaufen';
import { provideHttpDienste } from './http-services';

const SITZUNG: Sitzung = { id: '3', name: 'Test Muster', rolle: 'Admin', rechte: ['mitglieder'] };
const OHNE_SITZUNG = { status: 401, statusText: 'Unauthorized' };

describe('HTTP-Dienste', () => {
  let server: HttpTestingController;
  let auth: AuthService;
  let members: MemberService;
  let meldung: MeldungService;

  /** Startet die Anwendung. Dabei wird gleich die Sitzung geladen. */
  function starte(angemeldet = true): void {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpDienste(), provideHttpClientTesting()],
    });
    server = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    members = TestBed.inject(MemberService);
    meldung = TestBed.inject(MeldungService);
    const anfrage = server.expectOne('/api/sitzung');
    if (angemeldet) anfrage.flush(SITZUNG);
    else anfrage.flush({ code: 'nicht_angemeldet' }, OHNE_SITZUNG);
  }

  /** Alle Werte bis zum Ende. */
  const werte = <T>(anfrage: Observable<T>) => lastValueFrom(anfrage.pipe(toArray()));

  afterEach(() => server.verify());

  it('lädt beim Start die Sitzung', () => {
    starte();
    expect(auth.sitzung()).toEqual(SITZUNG);
  });

  it('meldet beim Start nichts, wenn niemand angemeldet ist', () => {
    starte(false);
    expect(auth.sitzung()).toBeNull();
    expect(meldung.meldung()).toBeNull();
  });

  it('schickt mit, wer angemeldet ist, damit nichts unter einer anderen Person durchgeht', () => {
    starte();
    members.count().subscribe();
    const anfrage = server.expectOne('/api/mitglieder/anzahl');
    expect(anfrage.request.headers.get('X-Person')).toBe(SITZUNG.id);
    anfrage.flush({ anzahl: 1 });
  });

  it('unterscheidet ein falsches Passwort von einem Ausfall', async () => {
    starte(false);
    const falsch = firstValueFrom(auth.login('test', 'x'));
    server.expectOne('/api/anmeldung').flush({ code: 'anmeldung_falsch' }, OHNE_SITZUNG);
    expect(await falsch).toBe(false);
    expect(meldung.meldung()).toBeNull();

    const ausfall = werte(auth.login('test', 'x'));
    server.expectOne('/api/anmeldung').flush('', { status: 500, statusText: 'Fehler' });
    expect(await ausfall).toEqual([]);
    expect(meldung.meldung()?.text).toContain('nicht erreichbar');
  });

  it('wählt die Meldung nach dem code und zeigt nie die des Servers', async () => {
    starte();
    const bekannt = werte(members.count());
    server
      .expectOne('/api/mitglieder/anzahl')
      .flush({ code: 'keine_berechtigung', meldung: 'intern' }, { status: 403, statusText: '' });
    expect(await bekannt).toEqual([]);
    expect(meldung.meldung()).toEqual({
      text: 'Dafür hast du keine Berechtigung.',
      art: 'hinweis',
    });

    const unbekannt = werte(members.count());
    server
      .expectOne('/api/mitglieder/anzahl')
      .flush({ code: 'neu', meldung: 'intern' }, { status: 418, statusText: '' });
    await unbekannt;
    expect(meldung.meldung()?.text).toBe('Das hat nicht geklappt. Bitte noch einmal versuchen.');
  });

  it('liefert null, wenn es das Mitglied nicht gibt', async () => {
    starte();
    const akte = firstValueFrom(members.get('2019-1'));
    server
      .expectOne('/api/mitglieder/2019-1')
      .flush({ code: 'nicht_gefunden' }, { status: 404, statusText: '' });
    expect(await akte).toBeNull();
    expect(meldung.meldung()).toBeNull();
  });

  describe('Abgelaufene Anmeldung', () => {
    const neuLaden = vi.fn();
    const ABGELAUFEN = { code: 'nicht_angemeldet' };
    const fenster = () => document.querySelectorAll('app-anmeldung-abgelaufen');

    beforeEach(async () => {
      neuLaden.mockClear();
      TestBed.overrideProvider(NEU_LADEN, { useValue: neuLaden });
      starte();
    });

    afterEach(() => TestBed.inject(Dialog).closeAll());

    /** Meldet sich im Fenster an, der Server antwortet mit dieser Person. */
    function meldeAn(sitzung: Sitzung): void {
      TestBed.tick();
      const [name, passwort] = fenster()[0].querySelectorAll('input');
      name.value = 'test';
      passwort.value = 'erfunden-123';
      fenster()[0]
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { cancelable: true }));
      server.expectOne('/api/anmeldung').flush(sitzung);
    }

    const laufeAb = (adresse: string) => server.expectOne(adresse).flush(ABGELAUFEN, OHNE_SITZUNG);

    it('lässt alles offen und lässt sich nicht einfach schließen', () => {
      const dialoge = TestBed.inject(Dialog);
      const zu = vi.spyOn(dialoge, 'closeAll');
      members.count().subscribe();
      laufeAb('/api/mitglieder/anzahl');

      expect(dialoge.openDialogs.length).toBe(1);
      const { config } = dialoge.openDialogs[0];
      expect(config.disableClose).toBe(true);
      expect(config.closeOnNavigation).toBe(false);
      expect(config.backdropClass).toBe('anmeldung-hintergrund');
      expect(zu).not.toHaveBeenCalled();
      expect(auth.sitzung()).toEqual(SITZUNG);
    });

    it('wiederholt nach derselben Person alle wartenden Anfragen, mit einem Fenster', () => {
      const anzahl = vi.fn();
      const zuletzt = vi.fn();
      const datei = new File(['x'], 'antrag.pdf', { type: 'application/pdf' });
      members.count().subscribe(anzahl);
      members.antragAblegen('2026-1', true, datei).subscribe(zuletzt);
      laufeAb('/api/mitglieder/anzahl');
      laufeAb('/api/mitglieder/2026-1/antrag');
      TestBed.tick();
      expect(fenster().length).toBe(1);

      meldeAn({ ...SITZUNG });
      server.expectOne('/api/mitglieder/anzahl').flush({ anzahl: 3 });
      const antrag = server.expectOne('/api/mitglieder/2026-1/antrag');
      expect(((antrag.request.body as FormData).get('antrag') as File).name).toBe('antrag.pdf');
      antrag.flush({});
      expect(anzahl).toHaveBeenCalledWith(3);
      expect(zuletzt).toHaveBeenCalled();
      expect(TestBed.inject(Dialog).openDialogs.length).toBe(0);
      expect(neuLaden).not.toHaveBeenCalled();
    });

    it('fragt niemanden neu, wenn inzwischen jemand anderer angemeldet ist', async () => {
      const spaet = werte(members.count());
      const anfrage = server.expectOne('/api/mitglieder/anzahl');
      auth.login('test', 'erfunden-123').subscribe();
      server.expectOne('/api/anmeldung').flush({ ...SITZUNG, id: 'jemand anderer' });
      anfrage.flush(ABGELAUFEN, OHNE_SITZUNG);

      expect(await spaet).toEqual([]);
      expect(TestBed.inject(Dialog).openDialogs.length).toBe(0);
      expect(meldung.meldung()).toBeNull();
    });

    it('wiederholt eine späte Antwort von vorher gleich, ohne neues Fenster', () => {
      members.count().subscribe();
      members.zuletztGeoeffnet().subscribe();
      const spaet = server.expectOne('/api/mitglieder/zuletzt');
      laufeAb('/api/mitglieder/anzahl');
      meldeAn(SITZUNG);
      server.expectOne('/api/mitglieder/anzahl').flush({ anzahl: 3 });

      spaet.flush(ABGELAUFEN, OHNE_SITZUNG);
      expect(TestBed.inject(Dialog).openDialogs.length).toBe(0);
      server.expectOne('/api/mitglieder/zuletzt').flush([]);
    });

    it('versucht es nur einmal noch, auch wenn die Sitzung wieder abläuft', () => {
      const wert = vi.fn();
      const ende = vi.fn();
      members.count().subscribe({ next: wert, complete: ende });
      laufeAb('/api/mitglieder/anzahl');
      meldeAn(SITZUNG);
      laufeAb('/api/mitglieder/anzahl');

      expect(ende).toHaveBeenCalled();
      expect(wert).not.toHaveBeenCalled();
      // Das Fenster kommt wieder, die Anfrage nicht.
      expect(TestBed.inject(Dialog).openDialogs.length).toBe(1);
      meldeAn(SITZUNG);
      server.expectNone('/api/mitglieder/anzahl');
    });

    it('schickt die alte Anfrage nie mit einer anderen Person und lädt neu', () => {
      members.count().subscribe();
      laufeAb('/api/mitglieder/anzahl');
      meldeAn({ ...SITZUNG, id: '9' });

      server.expectNone('/api/mitglieder/anzahl');
      expect(neuLaden).toHaveBeenCalledWith('/');
      // Bis neu geladen ist, bleibt alles verdeckt.
      expect(TestBed.inject(Dialog).openDialogs.length).toBe(1);
    });

    it('führt beim Abmelden zur Anmeldeseite, ohne die Anfrage zu wiederholen', () => {
      members.count().subscribe();
      laufeAb('/api/mitglieder/anzahl');
      TestBed.tick();
      fenster()[0].querySelector<HTMLButtonElement>('button[type=button]')!.click();
      server.expectOne('/api/sitzung').flush(ABGELAUFEN, OHNE_SITZUNG);

      expect(neuLaden).toHaveBeenCalledWith('/login');
      expect(auth.sitzung()).toBeNull();
      server.expectNone('/api/mitglieder/anzahl');
    });

    it('bleibt bei falschem Passwort und zu vielen Versuchen offen', () => {
      members.count().subscribe();
      laufeAb('/api/mitglieder/anzahl');
      TestBed.tick();
      const [name, passwort] = fenster()[0].querySelectorAll('input');
      name.value = 'test';
      passwort.value = 'falsch';
      const absenden = () =>
        fenster()[0]
          .querySelector('form')!
          .dispatchEvent(new Event('submit', { cancelable: true }));

      absenden();
      server.expectOne('/api/anmeldung').flush({ code: 'anmeldung_falsch' }, OHNE_SITZUNG);
      TestBed.tick();
      expect(fenster()[0].textContent).toContain('Benutzername oder Passwort stimmt nicht');

      absenden();
      server
        .expectOne('/api/anmeldung')
        .flush({ code: 'zu_viele_versuche' }, { status: 429, statusText: '' });
      expect(meldung.meldung()?.text).toContain('Zu viele Versuche');
      expect(TestBed.inject(Dialog).openDialogs.length).toBe(1);
    });
  });

  it('hat Texte für die neuen Fehler', async () => {
    starte();
    for (const code of [
      'svn_vergeben',
      'benutzername_vergeben',
      'letzter_admin',
      'passwort_falsch',
    ]) {
      const anfrage = werte(members.count());
      server.expectOne('/api/mitglieder/anzahl').flush({ code }, { status: 409, statusText: '' });
      await anfrage;
      expect(meldung.meldung()?.text, code).not.toContain('nicht geklappt');
    }
  });

  it('schickt beim Filtern die Seite mit', () => {
    starte();
    const filter = { vorname: '', nachname: 'Muster', svn: '', nr: '' };
    members.list(filter, 3).subscribe();
    const anfrage = server.expectOne('/api/mitglieder/filtern');
    expect(anfrage.request.body).toEqual({ ...filter, seite: 3 });
  });

  it('vergisst die Sitzung beim Abmelden erst, wenn der Server sie beendet hat', () => {
    starte();
    auth.logout().subscribe();
    server.expectOne('/api/sitzung').flush('', { status: 500, statusText: 'Fehler' });
    expect(auth.sitzung()).not.toBeNull();

    auth.logout().subscribe();
    server.expectOne('/api/sitzung').flush(null, { status: 204, statusText: '' });
    expect(auth.sitzung()).toBeNull();
  });

  it('schickt den unterschriebenen Antrag als Datei', () => {
    starte();
    const datei = new File(['x'], 'antrag.pdf', { type: 'application/pdf' });
    members.antragAblegen('2026-1', true, datei).subscribe();
    const teile = server.expectOne('/api/mitglieder/2026-1/antrag').request.body as FormData;
    expect(teile.get('unterschrieben')).toBe('true');
    expect((teile.get('antrag') as File).name).toBe('antrag.pdf');
  });

  it('schickt bei den Stammdaten nur geänderte Felder mit dem vorigen Wert', () => {
    starte();
    const vorher = { mobil: '1', email: 'a@example.com', kinder: '' } as Stammdaten;
    members.updateStammdaten('2019-1', vorher, { ...vorher, mobil: '2' }).subscribe();
    const anfrage = server.expectOne('/api/mitglieder/2019-1/stammdaten');
    expect(anfrage.request.method).toBe('PATCH');
    expect(anfrage.request.body).toEqual({ mobil: { vorher: '1', neu: '2' } });
  });

  it('sucht Dateien ohne den Suchtext in der Adresse und lädt eine je Anfrage hoch', () => {
    starte();
    const dateien = TestBed.inject(DateienService);
    dateien.dateien('', 'antrag').subscribe();
    const suche = server.expectOne('/api/dateien/filtern');
    expect(suche.request.body).toEqual({ ordnerId: '', suche: 'antrag' });

    dateien.hochladen('7', new File(['x'], 'a.pdf')).subscribe();
    const teile = server.expectOne('/api/dateien').request.body as FormData;
    expect(teile.get('ordnerId')).toBe('7');
    expect((teile.get('datei') as File).name).toBe('a.pdf');
    expect(dateien.dateiAdresse('12')).toBe('/api/dateien/12');
  });

  it('holt die Übersicht mit GET und die Berichte mit POST, der Zeitraum steht nicht in der Adresse', () => {
    starte();
    TestBed.inject(StatsService).overview().subscribe();
    expect(server.expectOne('/api/uebersicht').request.method).toBe('GET');

    const reports = TestBed.inject(ReportService);
    const zeitraum = { von: '01.01.2026', bis: '31.12.2026' };
    reports.members(zeitraum.von, zeitraum.bis).subscribe();
    reports.payments(zeitraum.von, zeitraum.bis).subscribe();
    for (const adresse of ['/api/berichte/mitglieder', '/api/berichte/zahlungen']) {
      const { request } = server.expectOne(adresse);
      expect(request.method, adresse).toBe('POST');
      expect(request.body, adresse).toEqual(zeitraum);
    }
  });

  it('schickt die Einträge der Akte an die Adressen aus dem Vertrag', () => {
    starte();
    const akte = '/api/mitglieder/2019-200716';
    const erwarte = (method: string, adresse: string, body: unknown = null) => {
      const { request } = server.expectOne(adresse);
      expect(request.method, adresse).toBe(method);
      expect(request.body, adresse).toEqual(body);
    };
    const key = '2019-200716';

    members.setBeratungStatus(key, 'a/1', 'Abgeschlossen').subscribe();
    erwarte('PUT', `${akte}/beratungen/a%2F1/status`, { status: 'Abgeschlossen' });
    for (const liste of ['notizen', 'sperrliste'] as const) {
      members.addEintrag(key, liste, 'Neu').subscribe();
      erwarte('POST', `${akte}/${liste}`, { text: 'Neu' });
      members.updateEintrag(key, liste, '7', 'Alt', 'Neu').subscribe();
      erwarte('PUT', `${akte}/${liste}/7`, { vorher: 'Alt', neu: 'Neu' });
      members.removeEintrag(key, liste, '7').subscribe();
      erwarte('DELETE', `${akte}/${liste}/7`);
    }
    members.removeDokument(key, '9').subscribe();
    erwarte('DELETE', `${akte}/dokumente/9`);

    const datei = new File(['x'], 'brief.pdf', { type: 'application/pdf' });
    members.addAnhang(key, '3', datei).subscribe();
    const { request } = server.expectOne(`${akte}/beratungen/3/anhang`);
    expect(request.method).toBe('POST');
    expect((request.body as FormData).get('datei')).toBeInstanceOf(File);
    expect((request.body as FormData).get('datei')).toHaveProperty('name', 'brief.pdf');
  });
});
