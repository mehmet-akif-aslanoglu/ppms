import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';
import { HttpProtokollService } from '../../core/http/http-services';
import { provideMockServices } from '../../core/mock/mock-services';
import { ProtokollEintrag } from '../../core/models';
import { ProtokollService } from '../../core/services';
import { heute } from '../../core/heute';
import { Protokoll } from './protokoll';

const EINTRAG: ProtokollEintrag = {
  id: '7',
  datum: '24.12.2026',
  zeit: '10:30',
  person: 'Defne Duru',
  aktion: 'geöffnet',
  year: 2019,
  num: 200716,
  mitglied: 'Test Muster',
};

const EXPORT: ProtokollEintrag = {
  ...EINTRAG,
  id: '9',
  aktion: 'Protokoll exportiert',
  year: null,
  num: null,
  mitglied: '',
};

describe('Protokoll', () => {
  let server: HttpTestingController;
  let fixture: ComponentFixture<Protokoll>;
  let seite: HTMLElement;

  async function antworte(erwartet: unknown, eintraege: ProtokollEintrag[], anzahl = 1) {
    const anfrage = server.expectOne('/api/protokoll/filtern');
    expect(anfrage.request.body).toEqual(erwartet);
    anfrage.flush({ eintraege, anzahl, seite: (erwartet as { seite: number }).seite });
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideMockServices(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ProtokollService, useClass: HttpProtokollService },
      ],
    });
    server = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Protokoll);
    seite = fixture.nativeElement;
  });

  it('führt zur Akte, außer das Mitglied gibt es nicht mehr', async () => {
    const weg = { ...EINTRAG, id: '8', num: 1, aktion: 'gelöscht', mitglied: '' };
    await antworte({ nr: '', seite: 1 }, [weg, EINTRAG], 2);
    const [erste, zweite] = seite.querySelectorAll('tbody tr');
    expect(erste.querySelector('a')).toBeNull();
    expect(erste.textContent).toContain('Gelöschtes Mitglied');
    expect(zweite.querySelector('a')!.getAttribute('href')).toBe('/mitglieder/2019-200716');
    expect(zweite.textContent).toContain('Akte geöffnet');
  });

  it('zeigt den Export des Protokolls ohne Mitglied', async () => {
    await antworte({ nr: '', seite: 1 }, [EXPORT]);
    const zeile = seite.querySelector('tbody tr')!;
    expect(zeile.textContent).toContain('Protokoll exportiert');
    expect(zeile.querySelector('.ohne-mitglied')!.textContent).toBe('–');
    expect(zeile.querySelector('a, .kartentitel')).toBeNull();
    expect(zeile.textContent).not.toMatch(/null|undefined|Gelöschtes/);
  });

  it('blättert und beginnt bei einer neuen Nummer wieder vorne', async () => {
    await antworte({ nr: '', seite: 1 }, [EINTRAG], 51);
    [...seite.querySelectorAll<HTMLButtonElement>('app-blaettern button')].at(-1)!.click();
    await antworte({ nr: '', seite: 2 }, [EINTRAG], 51);

    // Beim Tippen geht erst nach einer kurzen Pause eine einzige Anfrage hinaus.
    vi.useFakeTimers();
    const feld = seite.querySelector('input')!;
    for (const wert of ['200', '2007']) {
      feld.value = wert;
      feld.dispatchEvent(new Event('input'));
    }
    server.expectNone('/api/protokoll/filtern');
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await antworte({ nr: '2007', seite: 1 }, []);
    expect(seite.textContent).toContain('Keine Einträge');
  });

  it('zeigt bei einem Ausfall einen Fehler und lädt auf Wunsch neu', async () => {
    await antworte({ nr: '', seite: 1 }, []);
    const list = vi.spyOn(TestBed.inject(ProtokollService), 'list').mockReturnValue(EMPTY);
    fixture = TestBed.createComponent(Protokoll);
    seite = fixture.nativeElement;
    await fixture.whenStable();
    expect(seite.textContent).toContain('Das konnte nicht geladen werden.');
    expect(seite.textContent).not.toContain('Keine Einträge');

    list.mockRestore();
    seite.querySelector<HTMLButtonElement>('app-ladefehler button')!.click();
    await antworte({ nr: '', seite: 1 }, [EINTRAG]);
    expect(seite.querySelector('tbody tr')).not.toBeNull();
  });

  describe('Export', () => {
    const exportiere = async () => {
      [...seite.querySelectorAll('button')]
        .find((b) => b.textContent.includes('Als CSV exportieren'))!
        .click();
      await fixture.whenStable();
    };
    const tippe = (nummer: number, wert: string) => {
      const feld = seite.querySelectorAll<HTMLInputElement>('.export input')[nummer];
      feld.value = wert;
      feld.dispatchEvent(new Event('input'));
    };

    beforeEach(() => antworte({ nr: '', seite: 1 }, [EINTRAG]));
    afterEach(() => vi.restoreAllMocks());

    it('lädt genau das herunter, was die Seite zeigt, und zeigt danach den neuen Eintrag', async () => {
      let datei: Blob | undefined;
      let name = '';
      // jsdom kennt beides nicht.
      URL.createObjectURL = (blob) => ((datei = blob as Blob), 'blob:test');
      URL.revokeObjectURL = () => undefined;
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        name = this.download;
      });

      await exportiere();
      const anfrage = server.expectOne('/api/protokoll/exportieren');
      const von = `01.${heute().slice(3)}`;
      expect(anfrage.request.body).toEqual({ von, bis: heute() });
      await exportiere(); // Ein zweiter Klick schickt nichts mehr.
      const weg = { ...EINTRAG, id: '8', num: 1, aktion: 'gelöscht', mitglied: '' };
      anfrage.flush([{ ...EINTRAG, mitglied: '=1+1; Muster' }, weg, EXPORT]);

      expect(name).toBe(`Protokoll_${von}-${heute()}.csv`);
      const bytes = new Uint8Array(await datei!.arrayBuffer());
      expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
      expect(new TextDecoder().decode(bytes)).toBe(
        'Zeitpunkt;Mitarbeiter:in;Aktion;Mitglied;Mitgliedsnr.\r\n' +
          '24.12.2026 10:30;Defne Duru;Akte geöffnet;"\'=1+1; Muster";2019 200716\r\n' +
          '24.12.2026 10:30;Defne Duru;Mitglied gelöscht;Gelöschtes Mitglied;2019 1\r\n' +
          '24.12.2026 10:30;Defne Duru;Protokoll exportiert;;\r\n',
      );
      await antworte({ nr: '', seite: 1 }, [EINTRAG]);
      server.verify();
    });

    it('schickt nichts, wenn „bis“ vor „von“ liegt', async () => {
      tippe(0, '02.01.2026');
      tippe(1, '01.01.2026');
      await exportiere();
      expect(seite.textContent).toContain('„Bis“ liegt vor „Zeitraum von“');
      server.verify();
    });
  });
});
