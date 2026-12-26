import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpProtokollService } from '../../core/http/http-services';
import { provideMockServices } from '../../core/mock/mock-services';
import { ProtokollEintrag } from '../../core/models';
import { ProtokollService } from '../../core/services';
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
  von: '',
  bis: '',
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

  it('zeigt bei einem Export den Zeitraum, aber weder Mitglied noch Link', async () => {
    const zeitraum = { von: '01.01.2026', bis: '31.12.2026' };
    const aktion = 'Zahlungen exportiert';
    await antworte({ nr: '', seite: 1 }, [
      { ...EINTRAG, aktion, year: null, num: null, mitglied: '', ...zeitraum },
    ]);
    const zelle = seite.querySelector('tbody td:last-child')!;
    expect(seite.textContent).toContain('01.01.2026 bis 31.12.2026');
    expect(zelle.textContent!.trim()).toBe('');
    expect(zelle.classList.contains('ohne')).toBe(true);
    expect(seite.querySelector('tbody a')).toBeNull();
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

  it('blättert und beginnt bei einer neuen Nummer wieder vorne', async () => {
    await antworte({ nr: '', seite: 1 }, [EINTRAG], 51);
    [...seite.querySelectorAll('button')].at(-1)!.click();
    await antworte({ nr: '', seite: 2 }, [EINTRAG], 51);

    const feld = seite.querySelector('input')!;
    feld.value = '2007';
    feld.dispatchEvent(new Event('input'));
    await antworte({ nr: '2007', seite: 1 }, []);
    expect(seite.textContent).toContain('Keine Einträge');
  });
});
