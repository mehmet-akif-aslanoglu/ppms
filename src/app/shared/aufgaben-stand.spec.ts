import { TestBed } from '@angular/core/testing';
import { EMPTY, firstValueFrom, of, throwError } from 'rxjs';
import { provideMockServices } from '../core/mock/mock-services';
import { AufgabenService, AuthService, MemberService } from '../core/services';
import { AufgabenStand } from './aufgaben-stand';
import { MeldungService } from './meldung';

describe('AufgabenStand', () => {
  let stand: AufgabenStand;
  let aufgaben: AufgabenService;
  const ids = () => stand.faellig().map((a) => a.id);

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    aufgaben = TestBed.inject(AufgabenService);
    stand = TestBed.inject(AufgabenStand);
    TestBed.tick();
  });

  it('zählt Überfälliges und Heutiges für mich und für alle, das Früheste zuerst', () => {
    // a4 ist heute fällig, aber für jemand anderen.
    expect(ids()).toEqual(['a3', 'a1', 'a2']);
    expect(stand.offene()?.at(-1)?.bis).toBe('');
  });

  it('nimmt Abgehaktes sofort heraus und holt es mit „Rückgängig“ zurück', async () => {
    stand.erledige(stand.faellig()[0], true).subscribe();
    expect(ids()).toEqual(['a1', 'a2']);
    const erledigt = await firstValueFrom(aufgaben.erledigte(1));
    expect(erledigt.aufgaben[0]).toMatchObject({ id: 'a3', erledigtVon: 'Defne Duru' });

    TestBed.inject(MeldungService).drueckeKnopf();
    expect(ids()).toEqual(['a3', 'a1', 'a2']);
  });

  it('meldet einen Ausfall nur, solange noch nie etwas geladen wurde', () => {
    expect(stand.fehlt()).toBe(false);
    const offene = vi.spyOn(aufgaben, 'offene').mockReturnValue(EMPTY);
    stand.neuLaden();
    expect(stand.fehlt()).toBe(false);
    expect(ids()).toEqual(['a3', 'a1', 'a2']);

    // Neu gestartet, und der Server ist nicht erreichbar.
    const neu = TestBed.runInInjectionContext(() => new AufgabenStand());
    TestBed.tick();
    expect(neu.fehlt()).toBe(true);
    offene.mockReturnValue(throwError(() => new Error('offline')));
    neu.neuLaden();
    expect(neu.fehlt()).toBe(true);
    offene.mockReturnValue(of([]));
    neu.neuLaden();
    expect(neu.fehlt()).toBe(false);
    expect(neu.offene()).toEqual([]);
  });

  it('löscht in der Demo mit dem Mitglied auch dessen Aufgaben', async () => {
    await firstValueFrom(TestBed.inject(MemberService).remove('2019-200716'));
    const offene = await firstValueFrom(aufgaben.offene());
    expect(offene.some((a) => a.id === 'a2')).toBe(false);
  });
});
