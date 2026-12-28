import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, Subject, firstValueFrom } from 'rxjs';
import { provideMockServices } from '../core/mock/mock-services';
import { Aufgabe } from '../core/models';
import { AuthService } from '../core/services';
import { AufgabeZeile } from './aufgabe-zeile';
import { AufgabenStand } from './aufgaben-stand';

describe('AufgabeZeile', () => {
  let stand: AufgabenStand;

  async function zeile(aufgabe = stand.offene()![0], mitOeffnen = false) {
    const fixture = TestBed.createComponent(AufgabeZeile);
    fixture.componentRef.setInput('aufgabe', aufgabe);
    fixture.componentRef.setInput('mitOeffnen', mitOeffnen);
    await fixture.whenStable();
    const haken = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    const seite: HTMLElement = fixture.nativeElement;
    const abgehakt = vi.fn();
    fixture.componentInstance.abgehakt.subscribe(abgehakt);
    return { aufgabe, haken, seite, abgehakt };
  }

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideMockServices(), provideRouter([])] });
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    stand = TestBed.inject(AufgabenStand);
    TestBed.tick();
  });

  it('hakt mit einem Klick ab', async () => {
    const { aufgabe, haken } = await zeile();
    haken.click();
    expect(stand.offene()!.some((a) => a.id === aufgabe.id)).toBe(false);
  });

  it('meldet das Abhaken erst, wenn es gespeichert ist, und nicht bei einem Fehler', async () => {
    const { haken, abgehakt } = await zeile();
    const antwort = new Subject<Aufgabe>();
    const erledige = vi.spyOn(stand, 'erledige').mockReturnValue(EMPTY);
    haken.click();
    expect(abgehakt).not.toHaveBeenCalled();
    erledige.mockReturnValue(antwort);
    haken.click();
    expect(abgehakt).not.toHaveBeenCalled();
    antwort.next(stand.offene()![0]);
    expect(abgehakt).toHaveBeenCalledOnce();
  });

  it('nimmt keinen zweiten Klick an, solange gespeichert wird', async () => {
    const { haken } = await zeile();
    const erledige = vi.spyOn(stand, 'erledige').mockReturnValue(new Subject<Aufgabe>());
    haken.click();
    haken.click();
    expect(erledige).toHaveBeenCalledTimes(1);
    expect(haken.checked).toBe(true);
  });

  it('öffnet eine erledigte Aufgabe mit dem Knopf wieder', async () => {
    const offene = stand.offene()![0];
    stand.erledige(offene, true).subscribe();
    const erledigte = { ...offene, erledigtAm: '10.12.2026', erledigtVon: 'Defne Duru' };
    expect((await zeile(erledigte)).seite.querySelector('.oeffnen')).toBeNull();

    const { seite } = await zeile(erledigte, true);
    seite.querySelector<HTMLButtonElement>('.oeffnen')!.click();
    expect(stand.offene()!.some((a) => a.id === offene.id)).toBe(true);
  });
});
