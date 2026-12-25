import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, firstValueFrom } from 'rxjs';
import { provideMockServices } from '../core/mock/mock-services';
import { Aufgabe } from '../core/models';
import { AuthService } from '../core/services';
import { AufgabeZeile } from './aufgabe-zeile';
import { AufgabenStand } from './aufgaben-stand';

describe('AufgabeZeile', () => {
  let stand: AufgabenStand;

  async function zeile() {
    const aufgabe = stand.offene()![0];
    const fixture = TestBed.createComponent(AufgabeZeile);
    fixture.componentRef.setInput('aufgabe', aufgabe);
    await fixture.whenStable();
    const haken = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    return { aufgabe, haken };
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

  it('nimmt keinen zweiten Klick an, solange gespeichert wird', async () => {
    const { haken } = await zeile();
    const erledige = vi.spyOn(stand, 'erledige').mockReturnValue(new Subject<Aufgabe>());
    haken.click();
    haken.click();
    expect(erledige).toHaveBeenCalledTimes(1);
    expect(haken.checked).toBe(true);
  });
});
