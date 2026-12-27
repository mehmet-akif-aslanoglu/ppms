import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { ARTEN, SOURCES, TOPICS } from '../../core/models';
import { AuthService, Statistik, StatsService } from '../../core/services';
import { Uebersicht } from '../uebersicht/uebersicht';
import { Berichte } from './berichte';

const NULLEN: Statistik = {
  mitglieder: 0,
  mitgliederImMonat: 0,
  beitraege: 0,
  beitraegeVorjahr: 0,
  neue: 0,
  neueVorjahr: 0,
  beratungen: 0,
  beratungenVorjahr: 0,
  berater: [],
  topicSummen: TOPICS.map((t) => ({ name: t.name, anzahl: 0 })),
  arten: ARTEN.map((name) => ({ name, anzahl: 0 })),
  quellen: SOURCES.map((name) => ({ name, anzahl: 0 })),
  zeitraeume: ['Heute', 'Diese Woche', 'Dezember', 'November', '2026', 'Gesamt'].map((name) => ({
    name,
    beitraege: 0,
    anmeldungen: 0,
  })),
};

describe('Zahlen und Listen', () => {
  function richte(statistik: Statistik, rechte = ['export']): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideMockServices(),
        { provide: StatsService, useValue: { overview: () => of(statistik) } },
        {
          provide: AuthService,
          useValue: { sitzung: () => ({ id: 'p1', name: 'Test Muster', rolle: '', rechte }) },
        },
      ],
    });
  }

  async function zeige<T>(seite: new () => T): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(seite);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('zeigt den Export nur mit dem Recht „export“', async () => {
    richte(NULLEN, []);
    const seite = await zeige(Berichte);
    expect(seite.textContent).not.toContain('Als CSV exportieren');
    expect(seite.querySelector('app-textfeld')).toBeNull();
  });

  it('zeigt den Export mit dem Recht', async () => {
    richte(NULLEN);
    expect((await zeige(Berichte)).textContent).toContain('Als CSV exportieren');
  });

  it('kommt in den Berichten mit lauter Nullen zurecht', async () => {
    richte(NULLEN);
    const seite = await zeige(Berichte);
    expect(seite.innerHTML).not.toMatch(/NaN|Infinity/);
    expect(seite.textContent).toContain('2026 noch keine Beratungen');
    expect(seite.textContent).toContain('Noch keine Angaben');
  });

  it('nennt ohne Vorjahr keinen Prozentwert', async () => {
    richte({ ...NULLEN, beitraege: 59, beratungen: 1 });
    const seite = await zeige(Uebersicht);
    const kacheln = seite.querySelector('.kennzahlen')!.textContent;
    expect(kacheln).not.toMatch(/NaN|Infinity|%/);
    expect(kacheln).toContain('Bis 10.12.2025 noch nichts');
  });

  it('richtet die Achse auch bei kleinen Zahlen in ganzen Schritten aus', async () => {
    richte({
      ...NULLEN,
      beratungen: 3,
      berater: [{ name: 'Test Muster', values: [2, 1, 0, 0, 0, 0, 0] }],
      quellen: [{ name: 'Familie', anzahl: 1 }],
    });
    const seite = await zeige(Berichte);
    const achse = [...seite.querySelectorAll('.achse span')].map((s) => s.textContent);
    expect(achse).toEqual(['0', '1', '2', '3']);
    expect(seite.textContent).toContain('Bezogen auf 1 Mitglied mit Angabe');
  });
});
