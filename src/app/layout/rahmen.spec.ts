import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideMockServices } from '../core/mock/mock-services';
import { MeldungService } from '../shared/meldung';
import { Rahmen } from './rahmen';

describe('Rahmen', () => {
  it('nimmt beim Abmelden die Meldung mit, eine der Anmeldeseite bleibt stehen', () => {
    // Das kennt jsdom nicht.
    window.matchMedia ??= (() => new EventTarget()) as unknown as typeof matchMedia;
    TestBed.configureTestingModule({ providers: [provideMockServices(), provideRouter([])] });
    const meldung = TestBed.inject(MeldungService);
    const fixture = TestBed.createComponent(Rahmen);
    meldung.zeige('Termin gespeichert', 'erfolg', { text: 'Rückgängig', tun: () => {} });
    fixture.destroy();
    expect(meldung.meldung()).toBeNull();

    meldung.zeige('Neuer Code geschickt');
    TestBed.tick();
    expect(meldung.meldung()?.text).toBe('Neuer Code geschickt');
    meldung.schliesse();
  });
});
