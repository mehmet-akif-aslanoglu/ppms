import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Dialog } from '@angular/cdk/dialog';
import { provideRouter } from '@angular/router';
import { Observable, firstValueFrom, lastValueFrom, toArray } from 'rxjs';
import { MeldungService } from '../../shared/meldung';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { Stammdaten } from '../models';
import {
  AuthService,
  DateienService,
  MemberService,
  NachrichtenService,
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
    expect(await falsch).toBe('falsch');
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

    it('fragt im Fenster auch nach dem Code', () => {
      members.count().subscribe();
      laufeAb('/api/mitglieder/anzahl');
      TestBed.tick();
      const klicke = (text: string) => {
        [...fenster()[0].querySelectorAll('button')]
          .find((b) => b.textContent.trim() === text)!
          .click();
        TestBed.tick();
      };
      const codeNoetig = () =>
        server
          .expectOne('/api/anmeldung')
          .flush(
            { vorgang: 'geheim', an: 'd…@example.com' },
            { status: 202, statusText: 'Accepted' },
          );
      const [name, passwort] = fenster()[0].querySelectorAll('input');
      name.value = 'test';
      passwort.value = 'erfunden-123';
      klicke('Anmelden');
      codeNoetig();
      TestBed.tick();
      expect(fenster()[0].textContent).toContain('d…@example.com');

      klicke('Neuen Code schicken');
      codeNoetig();
      TestBed.tick();
      const feld = fenster()[0].querySelector('input')!;
      feld.value = '123 456';
      klicke('Anmelden');
      const anfrage = server.expectOne('/api/anmeldung/code');
      expect(anfrage.request.body).toEqual({ vorgang: 'geheim', code: '123456' });
      anfrage.flush(SITZUNG);
      server.expectOne('/api/mitglieder/anzahl').flush({ anzahl: 3 });
      expect(TestBed.inject(Dialog).openDialogs.length).toBe(0);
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

  it('meldet, dass ein Code nötig ist, und beginnt die Sitzung erst damit', async () => {
    starte(false);
    const erster = firstValueFrom(auth.login(' test ', 'erfunden-123'));
    const antwort = { vorgang: 'geheim', an: 'd…@example.com' };
    server.expectOne('/api/anmeldung').flush(antwort, { status: 202, statusText: 'Accepted' });
    expect(await erster).toEqual(antwort);
    expect(auth.sitzung()).toBeNull();

    const falsch = firstValueFrom(auth.codeEinloesen('geheim', '000000'));
    server.expectOne('/api/anmeldung/code').flush({ code: 'code_falsch' }, OHNE_SITZUNG);
    expect(await falsch).toBe('falsch');
    expect(meldung.meldung()).toBeNull();

    const richtig = firstValueFrom(auth.codeEinloesen('geheim', '123456'));
    const anfrage = server.expectOne('/api/anmeldung/code');
    expect(anfrage.request.body).toEqual({ vorgang: 'geheim', code: '123456' });
    anfrage.flush(SITZUNG);
    expect(await richtig).toBe('angemeldet');
    expect(auth.sitzung()).toEqual(SITZUNG);
  });

  it('hat einen Text, wenn sich der Code nicht verschicken lässt', async () => {
    starte(false);
    const ende = werte(auth.login('test', 'x'));
    server
      .expectOne('/api/anmeldung')
      .flush({ code: 'mail_fehlgeschlagen' }, { status: 503, statusText: '' });
    expect(await ende).toEqual([]);
    expect(meldung.meldung()?.text).toContain('nicht verschicken');
  });

  it('fragt Nachrichten mit den richtigen Adressen an, Stilles ohne Meldung', async () => {
    starte();
    const chat = TestBed.inject(NachrichtenService);
    const AUS = { status: 500, statusText: '' };

    const liste = werte(chat.unterhaltungen(true));
    server.expectOne('/api/nachrichten/unterhaltungen').flush('', AUS);
    expect(await liste).toEqual([]);
    expect(meldung.meldung()).toBeNull();

    chat.nachrichten('4', 200, true).subscribe();
    const filtern = server.expectOne('/api/nachrichten/unterhaltungen/4/filtern');
    expect(filtern.request.body).toEqual({ anzahl: 200 });
    filtern.flush({ nachrichten: [], weitere: false });

    chat.senden('4', { text: 'hallo', verweise: [] }).subscribe();
    server.expectOne('/api/nachrichten/unterhaltungen/4').flush({});

    chat.gelesen('4', '9').subscribe();
    const gelesen = server.expectOne('/api/nachrichten/unterhaltungen/4/gelesen');
    expect([gelesen.request.method, gelesen.request.body]).toEqual(['PUT', { nachrichtId: '9' }]);
    gelesen.flush('', AUS);
    expect(meldung.meldung()).toBeNull();

    chat.beginnen(['2', '5'], 'Pension').subscribe();
    const neu = server.expectOne('/api/nachrichten/unterhaltungen');
    expect(neu.request.body).toEqual({ personen: ['2', '5'], name: 'Pension' });
    neu.flush({});

    const vorher = { name: 'Pension', personen: ['3', '2'] };
    const danach = { name: 'Renten', personen: ['3', '2'] };
    chat.aendern('4', vorher, danach).subscribe();
    const aendern = server.expectOne('/api/nachrichten/unterhaltungen/4');
    expect([aendern.request.method, aendern.request.body]).toEqual([
      'PUT',
      { vorher, neu: danach },
    ]);
    aendern.flush({ code: 'inzwischen_geaendert' }, { status: 409, statusText: '' });
    expect(meldung.meldung()?.text).toContain('inzwischen geändert');

    chat.loeschen('9').subscribe();
    const loeschen = server.expectOne('/api/nachrichten/9');
    expect(loeschen.request.method).toBe('DELETE');
    loeschen.flush(null, { status: 204, statusText: '' });
  });

  it('holt Zahlen und Listen, ohne den Zeitraum in der Adresse', () => {
    starte();
    TestBed.inject(StatsService).overview().subscribe();
    expect(server.expectOne('/api/statistik').request.method).toBe('GET');

    const berichte = TestBed.inject(ReportService);
    const zeitraum = { von: '01.01.2026', bis: '31.01.2026' };
    berichte.members(zeitraum.von, zeitraum.bis).subscribe();
    expect(server.expectOne('/api/berichte/mitglieder').request.body).toEqual(zeitraum);
    berichte.payments(zeitraum.von, zeitraum.bis).subscribe();
    expect(server.expectOne('/api/berichte/zahlungen').request.body).toEqual(zeitraum);
  });

  it('behält eine Nachricht, wenn das Senden fehlschlägt', () => {
    starte();
    const stand = TestBed.inject(NachrichtenStand);
    TestBed.tick();
    server.expectOne('/api/nachrichten/unterhaltungen').flush([]);
    const inhalt = { text: 'hallo', verweise: [] };
    stand.senden('4', inhalt).subscribe();
    server
      .expectOne('/api/nachrichten/unterhaltungen/4')
      .flush('', { status: 500, statusText: '' });
    expect(stand.gescheitert()).toEqual([{ unterhaltung: '4', inhalt }]);
  });

  it('fragt alle 30 Sekunden still nach, aber nicht in einem verdeckten Tab', () => {
    vi.useFakeTimers();
    const sicht = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    starte();
    const stand = TestBed.inject(NachrichtenStand);
    TestBed.tick();
    server.expectOne('/api/nachrichten/unterhaltungen').flush('', { status: 500, statusText: '' });
    expect(stand.fehlt()).toBe(true);
    meldung.meldung.set(null);

    vi.advanceTimersByTime(30_000);
    server.expectOne('/api/nachrichten/unterhaltungen').flush('', { status: 500, statusText: '' });
    expect(meldung.meldung()).toBeNull();

    sicht.mockReturnValue('hidden');
    vi.advanceTimersByTime(60_000);
    server.expectNone('/api/nachrichten/unterhaltungen');

    sicht.mockReturnValue('visible');
    vi.advanceTimersByTime(30_000);
    server.expectOne('/api/nachrichten/unterhaltungen').flush([]);
    expect(stand.fehlt()).toBe(false);
    TestBed.resetTestingModule();
    sicht.mockRestore();
    vi.useRealTimers();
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

    members.list(filter, 1, { feld: 'ort', absteigend: false }).subscribe();
    expect(server.expectOne('/api/mitglieder/filtern').request.body).toEqual({
      ...filter,
      seite: 1,
      sortierung: 'ort',
      absteigend: false,
    });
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

  it('schickt ein Dokument für die Akte als Datei', () => {
    starte();
    const datei = new File(['x'], 'vollmacht.docx');
    members.dokumentAblegen('2019-1', datei).subscribe();
    const anfrage = server.expectOne('/api/mitglieder/2019-1/dokumente');
    expect(anfrage.request.method).toBe('POST');
    const teile = anfrage.request.body as FormData;
    expect([...teile.keys()]).toEqual(['datei']);
    expect((teile.get('datei') as File).name).toBe('vollmacht.docx');
  });

  it('schickt den unterschriebenen Antrag als Datei', () => {
    starte();
    const datei = new File(['x'], 'antrag.pdf', { type: 'application/pdf' });
    members.antragAblegen('2026-1', true, datei).subscribe();
    const teile = server.expectOne('/api/mitglieder/2026-1/antrag').request.body as FormData;
    expect(teile.get('unterschrieben')).toBe('true');
    expect((teile.get('antrag') as File).name).toBe('antrag.pdf');
  });

  it('meldet die geprüften Angaben mit Name und Geburtsdatum im Rumpf', () => {
    const angaben = { vorname: 'Nermin', nachname: 'Kırdal', geburt: '03.11.1957' };
    starte();
    members.datenGeprueft('2020-201926', angaben).subscribe();
    const anfrage = server.expectOne('/api/mitglieder/2020-201926/daten-geprueft');
    expect(anfrage.request.method).toBe('PUT');
    expect(anfrage.request.body).toEqual(angaben);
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

  it('kennt die Adressen für Notizen und Sperrliste', async () => {
    starte();
    const notiz = { id: '7', datum: '', autor: '', text: 'Alt' };
    const basis = '/api/mitglieder/2019-1';
    const faelle: [Observable<unknown>, string, string, unknown][] = [
      [members.notizAnlegen('2019-1', 'Neu'), 'POST', '/notizen', { text: 'Neu' }],
      [
        members.notizAendern('2019-1', notiz, 'Neu'),
        'PUT',
        '/notizen/7',
        { vorher: 'Alt', neu: 'Neu' },
      ],
      [members.notizLoeschen('2019-1', '7'), 'DELETE', '/notizen/7', null],
      [members.sperren('2019-1', 'Grund'), 'POST', '/sperrliste', { text: 'Grund' }],
      [members.sperreAufheben('2019-1', '3'), 'POST', '/sperrliste/3/aufheben', null],
    ];
    for (const [aufruf, methode, pfad, inhalt] of faelle) {
      aufruf.subscribe();
      const { request } = server.expectOne(basis + pfad);
      expect([request.method, request.body]).toEqual([methode, inhalt]);
    }
    const gesperrt = firstValueFrom(members.istGesperrt('2019-1'));
    server.expectOne(`${basis}/gesperrt`).flush({ gesperrt: true });
    expect(await gesperrt).toBe(true);
  });
});
