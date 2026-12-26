import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, Observable, firstValueFrom, of } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { Statistik, StatsService } from '../../core/services';
import { Auswertungen } from '../berichte/auswertungen';
import { Uebersicht } from './uebersicht';

describe('Zahlen der Übersicht und der Berichte', () => {
  let demo: Statistik;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    demo = await firstValueFrom(TestBed.inject(StatsService).overview());
  });

  const liefere = (...antworten: Observable<Statistik>[]) => {
    const overview = vi.spyOn(TestBed.inject(StatsService), 'overview');
    for (const antwort of antworten) overview.mockReturnValueOnce(antwort);
  };

  /** Wie in der Datenbank ganz am Anfang. */
  const leer = (): Statistik => ({
    mitglieder: 0,
    mitgliederImMonat: 0,
    beitraege: 0,
    beitraegeVorjahr: 0,
    neue: 0,
    neueVorjahr: 0,
    beratungen: 0,
    beratungenVorjahr: 0,
    berater: [],
    topicSummen: demo.topicSummen.map((t) => ({ ...t, anzahl: 0 })),
    arten: demo.arten.map((a) => ({ ...a, anzahl: 0 })),
    quellen: demo.quellen.map((q) => ({ ...q, anzahl: 0 })),
    zeitraeume: demo.zeitraeume.map((z) => ({ ...z, beitraege: 0, anmeldungen: 0 })),
  });

  const zeige = async (seite: typeof Uebersicht | typeof Auswertungen) => {
    const fixture = TestBed.createComponent<unknown>(seite);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  };

  for (const [name, seite, inhalt] of [
    ['Übersicht', Uebersicht, '.kennzahlen'],
    ['Berichte', Auswertungen, '.diagramme'],
  ] as const) {
    it(`${name}: meldet einen Ausfall und lädt auf Wunsch noch einmal`, async () => {
      // Ohne Wert endet das Laden, wenn die Anfrage scheitert.
      liefere(EMPTY, of(demo));
      const { fixture, element } = await zeige(seite);
      expect(element.querySelector('app-ladefehler')).not.toBeNull();
      expect(element.querySelector(inhalt)).toBeNull();

      element.querySelector<HTMLButtonElement>('app-ladefehler button')!.click();
      await fixture.whenStable();
      expect(element.querySelector('app-ladefehler')).toBeNull();
      expect(element.querySelector(inhalt)).not.toBeNull();
    });

    it(`${name}: zeigt ohne jede Zahl weder „NaN“ noch „∞“`, async () => {
      liefere(of(leer()));
      const { element } = await zeige(seite);
      expect(element.querySelector(inhalt)).not.toBeNull();
      expect(element.innerHTML).not.toMatch(/NaN|∞|Infinity/);
    });
  }

  it('vergleicht Beiträge und Beratungen nicht mit einem leeren Vorjahr', async () => {
    liefere(of({ ...demo, beitraegeVorjahr: 0, beratungenVorjahr: 0, neueVorjahr: 0 }));
    const { element } = await zeige(Uebersicht);
    const karten = [...element.querySelectorAll('.kennzahlen li')];
    expect(karten.map((k) => k.querySelector('.zusatz') !== null)).toEqual([
      true,
      false,
      true,
      false,
    ]);
    expect(element.querySelector('.schlecht')).toBeNull();
    expect(element.innerHTML).not.toMatch(/NaN|∞|Infinity/);
  });

  it('gibt „Keine Angabe“ eine eigene Farbe', async () => {
    liefere(of({ ...demo, quellen: [...demo.quellen, { name: 'Keine Angabe', anzahl: 3 }] }));
    const { element } = await zeige(Auswertungen);
    const punkte = [...element.querySelectorAll<HTMLElement>('.quellen .punkt')];
    expect(punkte.at(-1)!.style.background).toBe('var(--quelle-fehlt)');
  });
});
