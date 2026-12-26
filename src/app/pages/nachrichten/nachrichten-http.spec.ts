import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpDienste } from '../../core/http/http-services';
import { Unterhaltung } from '../../core/models';
import { NachrichtenService, Sitzung } from '../../core/services';
import { MeldungService } from '../../shared/meldung';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { Nachrichten } from './nachrichten';

const SITZUNG: Sitzung = {
  id: '3',
  name: 'Test Muster',
  rolle: 'Mitarbeiter:in',
  rechte: ['nachrichten'],
};
const LISTE = '/api/unterhaltungen';
const AUSFALL = { status: 502, statusText: 'Bad Gateway' };

/** Zwei mit gleichem Namen: Unterschieden wird nur nach der id. */
const DIREKT: Unterhaltung = {
  id: '7',
  art: 'direkt',
  name: '',
  personen: [
    { id: '3', name: 'Test Muster' },
    { id: '4', name: 'Test Muster' },
  ],
  angelegtVonId: '',
  darfAendern: false,
  ungelesen: 0,
  letzte: {
    id: '11',
    vonId: '4',
    von: 'Test Muster',
    datum: '01.12.2026',
    zeit: '10:00',
    text: 'Hallo',
    verweise: [],
  },
};

describe('Nachrichten mit Backend', () => {
  let server: HttpTestingController;
  let stand: NachrichtenStand;
  let meldung: MeldungService;

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      },
    );
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpDienste(), provideHttpClientTesting()],
    });
    server = TestBed.inject(HttpTestingController);
    server.expectOne('/api/sitzung').flush(SITZUNG);
    meldung = TestBed.inject(MeldungService);
    stand = TestBed.inject(NachrichtenStand);
    TestBed.tick();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('hebt den Text auf, wenn das Senden scheitert', () => {
    server.expectOne(LISTE).flush([DIREKT]);
    const inhalt = { text: 'nicht verlieren', verweise: [] };
    for (const [code, status] of [
      ['ungueltig', 422],
      ['nicht_gefunden', 404],
      ['serverfehler', 500],
    ] as const) {
      stand.gescheitert.set([]);
      stand.senden('7', inhalt).subscribe();
      server.expectOne(`${LISTE}/7/nachrichten`).flush({ code }, { status, statusText: 'Fehler' });
      expect(stand.gescheitert()).toEqual([{ unterhaltung: '7', inhalt }]);
      expect(meldung.meldung()?.text).toBe('Senden fehlgeschlagen. Bitte noch einmal versuchen.');
    }
    stand.gescheitert.set([]);
    stand.senden('7', inhalt).subscribe();
    server.expectOne(`${LISTE}/7/nachrichten`).error(new ProgressEvent('error'));
    expect(stand.gescheitert()).toHaveLength(1);
  });

  it('unterscheidet einen Ausfall ohne Daten von einer leeren Liste', () => {
    server.expectOne(LISTE).flush('', AUSFALL);
    expect(stand.unterhaltungen()).toBeUndefined();
    expect(stand.ausfall()).toBe(true);
    expect(meldung.meldung()).toBeNull();

    stand.nochmal();
    server.expectOne(LISTE).flush([DIREKT]);
    expect(stand.ausfall()).toBe(false);
    stand.neuLaden();
    server.expectOne(LISTE).flush('', AUSFALL);
    expect(stand.unterhaltungen()).toEqual([DIREKT]);
  });

  it('versucht „gelesen“ nach einem Ausfall beim nächsten Laden noch einmal', async () => {
    const neu = { ...DIREKT, ungelesen: 1 };
    server.expectOne(LISTE).flush([neu]);
    const fixture = TestBed.createComponent(Nachrichten);
    fixture.componentRef.setInput('chat', '7');
    const laden = async () => {
      TestBed.tick();
      server.expectOne(`${LISTE}/7/nachrichten/laden`).flush({
        nachrichten: [DIREKT.letzte],
        mehr: false,
      });
      TestBed.tick();
    };
    await laden();
    server.expectOne(`${LISTE}/7/gelesen`).flush('', AUSFALL);
    stand.neuLaden();
    server.expectOne(LISTE).flush([{ ...neu }]);
    await laden();
    server.expectOne(`${LISTE}/7/gelesen`).flush(null, { status: 204, statusText: 'No Content' });

    // Die andere Person heißt gleich, ist aber nicht man selbst.
    const seite: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();
    expect(seite.querySelector('li.eigene')).toBeNull();
    expect(seite.querySelector('.chat h2')?.textContent).toBe('Test Muster');
  });

  it('schickt die Anfragen für Gruppe, Verlassen und Löschen', () => {
    server.expectOne(LISTE).flush([]);
    const chat = TestBed.inject(NachrichtenService);
    const gruppe = { name: 'Pension', personenIds: ['4'] };

    chat.gruppeAendern('7', gruppe, gruppe, true).subscribe();
    const aendern = server.expectOne(`${LISTE}/7`);
    expect(aendern.request.method).toBe('PUT');
    expect(aendern.request.body).toEqual({ vorher: gruppe, neu: gruppe, freigeben: true });
    aendern.flush(DIREKT);

    chat.verlassen('7').subscribe();
    const verlassen = server.expectOne(`${LISTE}/7/teilnahme`);
    expect(verlassen.request.method).toBe('DELETE');
    verlassen.flush(null);

    chat.loeschen('7', '11').subscribe();
    const loeschen = server.expectOne(`${LISTE}/7/nachrichten/11`);
    expect(loeschen.request.method).toBe('DELETE');
    loeschen.flush(null);
  });
});
