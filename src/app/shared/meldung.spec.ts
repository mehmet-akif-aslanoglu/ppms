import { TestBed } from '@angular/core/testing';
import { MeldungAnzeige, MeldungService } from './meldung';

describe('MeldungService', () => {
  let service: MeldungService;
  const nach = (ms: number) => {
    vi.advanceTimersByTime(ms);
    return service.meldung() !== null;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(MeldungService);
  });
  afterEach(() => vi.useRealTimers());

  it('zeigt Hinweise und Meldungen mit Knopf länger', () => {
    const knopf = { text: 'Rückgängig', tun: () => {} };
    for (const [zeige, dauer] of [
      [() => service.zeige('Gespeichert'), 4500],
      [() => service.zeige('Gespeichert', 'erfolg', knopf), 8000],
      [() => service.zeige('Gespeichert', 'hinweis'), 10_000],
      [() => service.zeige('Gespeichert', 'hinweis', knopf), 10_000],
    ] as const) {
      zeige();
      expect(nach(dauer - 1)).toBe(true);
      expect(nach(1)).toBe(false);
    }
  });

  it('bleibt stehen, solange Zeiger oder Fokus darauf sind, und zählt dann neu', () => {
    service.zeige('Gespeichert');
    nach(4000);
    service.halte('zeiger');
    service.halte('fokus');
    expect(nach(60_000)).toBe(true);
    service.lasse('zeiger');
    expect(nach(60_000)).toBe(true);
    service.lasse('fokus');
    expect(nach(4499)).toBe(true);
    expect(nach(1)).toBe(false);
  });

  it('gibt den Fokus nach dem Knopf an die Überschrift', () => {
    const seite = document.createElement('main');
    seite.innerHTML = '<h1>Dateien</h1>';
    document.body.append(seite);
    const fixture = TestBed.createComponent(MeldungAnzeige);
    document.body.append(fixture.nativeElement);
    service.zeige('Gelöscht', 'erfolg', { text: 'Rückgängig', tun: () => {} });
    fixture.detectChanges();
    const knopf = fixture.nativeElement.querySelector('button');
    knopf.focus();
    knopf.click();
    TestBed.tick();
    expect(document.activeElement).toBe(seite.querySelector('h1'));
    seite.remove();
  });

  it('hat nur bei Hinweisen ein X', () => {
    const fixture = TestBed.createComponent(MeldungAnzeige);
    const seite: HTMLElement = fixture.nativeElement;
    service.zeige('Gespeichert');
    fixture.detectChanges();
    expect(seite.querySelector('.zu')).toBeNull();
    service.zeige('Senden fehlgeschlagen', 'hinweis');
    fixture.detectChanges();
    seite.querySelector<HTMLElement>('.zu')!.click();
    expect(service.meldung()).toBeNull();
  });
});
