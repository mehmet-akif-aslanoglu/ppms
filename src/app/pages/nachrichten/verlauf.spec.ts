import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, firstValueFrom, of } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { Termin } from '../../core/models';
import { VERWEIS } from '../../core/nachrichten';
import { AuthService, NachrichtenService, TerminService } from '../../core/services';
import { Verlauf } from './verlauf';

const VOM_SERVER: Termin = {
  id: '77',
  datum: '15.12.2026',
  von: '09:00',
  dauer: 30,
  leistungId: '1',
  beraterId: '3',
  berater: 'Test Berater',
  mitgliedNr: '',
  name: 'Test Muster',
  telefon: '',
  notiz: '',
  status: 'Geplant',
};

describe('Termine in Nachrichten', () => {
  const list = vi.fn();

  /** Ohne `mitBackend` läuft die Demo. */
  async function richte(mitBackend: boolean): Promise<NachrichtenService> {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideMockServices(),
        mitBackend ? { provide: TerminService, useValue: { list } } : [],
      ],
    });
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    return TestBed.inject(NachrichtenService);
  }

  /** Die Knöpfe zum Öffnen eines Termins in dieser Unterhaltung, und der ganze Text. */
  async function zeige(chat: NachrichtenService, id: string) {
    const fixture = TestBed.createComponent(Verlauf);
    fixture.componentRef.setInput('nachrichten', await firstValueFrom(chat.nachrichten(id)));
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    return {
      knoepfe: [...seite.querySelectorAll('button.verweis')].map((b) => b.textContent),
      text: seite.textContent,
    };
  }

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      },
    );
    list.mockReset().mockReturnValue(of([VOM_SERVER]));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('lässt sich in der Demo öffnen', async () => {
    const chat = await richte(false);
    const { knoepfe } = await zeige(chat, 'u3');
    expect(knoepfe.length).toBeGreaterThan(0);
  });

  it('ist mit Backend ein Beispieltermin nur zum Lesen', async () => {
    const chat = await richte(true);
    const { knoepfe, text } = await zeige(chat, 'u3');
    expect(knoepfe).toEqual([]);
    expect(text).toContain('Erdal Kırsoy');
    expect(list).not.toHaveBeenCalled();
  });

  it('kommt ein selbst eingefügter Termin vom Server und lässt sich öffnen', async () => {
    const chat = await richte(true);
    const verweise = [{ art: 'termin' as const, id: '77' }];
    const neu = await firstValueFrom(chat.senden('u5', { text: VERWEIS, verweise }));
    expect(neu.verweise[0]).toMatchObject({ termin: { name: 'Test Muster' } });
    list.mockClear();
    const { knoepfe } = await zeige(chat, 'u5');
    expect(knoepfe.at(-1)).toContain('Test Muster');
    expect(list).toHaveBeenLastCalledWith('10.11.2026', '10.12.2027', true, true);

    // Ein Mitglied, das nur der Server kennt, ist nicht gelöscht. Zu sehen ist seine Nummer.
    const mitglied = [{ art: 'mitglied' as const, id: '2026-299999' }];
    await firstValueFrom(chat.senden('u5', { text: VERWEIS, verweise: mitglied }));
    const { text } = await zeige(chat, 'u5');
    expect(text).toContain('2026 299999');
    expect(text).not.toContain('Die Akte von 0');
    expect(text.match(/Gelöschtes Mitglied/g)).toHaveLength(1);

    // Bei einem Ausfall ist trotzdem gesendet.
    list.mockReturnValue(EMPTY);
    const nochmal = await firstValueFrom(chat.senden('u5', { text: VERWEIS, verweise }));
    expect(nochmal.verweise[0]).toMatchObject({ termin: null });
  });
});
