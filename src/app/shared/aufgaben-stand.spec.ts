import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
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

  it('löscht in der Demo mit dem Mitglied auch dessen Aufgaben', async () => {
    await firstValueFrom(TestBed.inject(MemberService).remove('2019-200716'));
    const offene = await firstValueFrom(aufgaben.offene());
    expect(offene.some((a) => a.id === 'a2')).toBe(false);
  });
});
