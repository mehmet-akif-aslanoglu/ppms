import { TestBed } from '@angular/core/testing';
import { provideMockServices } from '../core/mock/mock-services';
import { MockStore } from '../core/mock/mock-store';
import { AnwesenheitWahl } from './anwesenheit';
import { MeldungService } from './meldung';
import { TermineGeaendert } from './termine-geaendert';

/** Heute ist der 10.12.2026, 10:30 Uhr. */
describe('AnwesenheitWahl', () => {
  async function zeige() {
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    const store = TestBed.inject(MockStore);
    const termin = store
      .termine()
      .find((t) => t.datum === '10.12.2026' && t.status === 'Geplant' && t.von <= '10:30')!;
    const stand = () => store.termine().find((t) => t.id === termin.id)!.anwesenheit;
    const fixture = TestBed.createComponent(AnwesenheitWahl);
    fixture.componentRef.setInput('termin', { ...termin, anwesenheit: '' });
    await fixture.whenStable();
    const knoepfe = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    return { fixture, knoepfe, stand };
  }

  it('zeigt im gewählten Knopf ein Symbol', async () => {
    const { fixture, knoepfe } = await zeige();
    const symbole = () => knoepfe.map((k) => k.querySelectorAll('svg').length);
    expect(symbole()).toEqual([0, 0]);
    knoepfe[0].click();
    await fixture.whenStable();
    expect(symbole()).toEqual([1, 0]);
    knoepfe[1].click();
    await fixture.whenStable();
    expect(symbole()).toEqual([0, 1]);
  });

  it('nimmt mit „Rückgängig“ auch zurück, wenn die Zeile schon weg ist', async () => {
    const { fixture, knoepfe, stand } = await zeige();
    const meldung = TestBed.inject(MeldungService);
    const geladen = vi.fn();
    TestBed.inject(TermineGeaendert).aenderungen.subscribe(geladen);
    knoepfe[1].click();
    expect(stand()).toBe('Nicht erschienen');
    expect(meldung.meldung()?.text).toBe('Als nicht erschienen eingetragen');

    fixture.destroy();
    meldung.drueckeKnopf();
    expect(stand()).toBe('');
    expect(meldung.meldung()?.text).toBe('Eintrag entfernt');
    expect(geladen).toHaveBeenCalledOnce();
  });
});
