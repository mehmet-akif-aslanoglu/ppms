import { TestBed } from '@angular/core/testing';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Observable, Subject } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { Payment } from '../../core/models';
import { MeldungService } from '../../shared/meldung';
import { BeratungDialog, EintragDialog, ZahlungDialog } from './dialoge';

describe('Dialoge der Akte', () => {
  const close = vi.fn();

  async function oeffne(speichern: () => Observable<void>) {
    TestBed.configureTestingModule({
      providers: [
        provideMockServices(),
        { provide: DialogRef, useValue: { close } },
        { provide: DIALOG_DATA, useValue: { speichern } },
      ],
    });
    const fixture = TestBed.createComponent(BeratungDialog);
    await fixture.whenStable();
    return fixture;
  }

  it('bleibt bei einem Fehler offen und schickt nichts doppelt', async () => {
    let antwort = new Subject<void>();
    const speichern = vi.fn(() => (antwort = new Subject<void>()));
    const { nativeElement } = await oeffne(speichern);
    const absenden = () => nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

    absenden();
    absenden(); // zweiter Klick oder Enter während des Speicherns
    expect(speichern).toHaveBeenCalledTimes(1);

    antwort.complete(); // fehlgeschlagen: zu Ende ohne Wert
    expect(close).not.toHaveBeenCalled();

    absenden();
    expect(speichern).toHaveBeenCalledTimes(2);
    antwort.next();
    antwort.complete();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('enthält die Meldung auch selbst, für Vorleseprogramme', async () => {
    const fixture = await oeffne(() => new Subject<void>());
    const ansage = fixture.nativeElement.querySelector('[role=status]');
    expect(ansage.textContent.trim()).toBe('');

    TestBed.inject(MeldungService).zeige('Bitte die Eingaben prüfen.', 'hinweis');
    await fixture.whenStable();
    expect(ansage.textContent.trim()).toBe('Bitte die Eingaben prüfen.');
  });
});

describe('Dialog „Zahlung“', () => {
  const speichern = vi.fn((_zahlung: Payment) => new Subject<void>());

  async function oeffne() {
    speichern.mockClear();
    const zahlungen: Payment[] = [{ jahr: 2026, datum: '01.12.2026', betrag: 30, art: 'Bar' }];
    const member = { year: 2025, seit: '01.06.2025', marks: { 2026: 'teilweise' } };
    TestBed.configureTestingModule({
      providers: [
        provideMockServices(),
        { provide: DialogRef, useValue: { close: vi.fn() } },
        { provide: DIALOG_DATA, useValue: { speichern, zahlungen, member } },
      ],
    });
    const fixture = TestBed.createComponent(ZahlungDialog);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const betrag = seite.querySelector<HTMLInputElement>('input.eingabe')!;
    const jahr = seite.querySelector('select')!;
    return {
      seite,
      betrag,
      async waehle(index: number) {
        jahr.selectedIndex = index;
        jahr.dispatchEvent(new Event('change'));
        await fixture.whenStable();
      },
      async setzeDatum(wert: string) {
        const datum = seite.querySelectorAll<HTMLInputElement>('input.eingabe')[1];
        datum.value = wert;
        datum.dispatchEvent(new Event('input'));
        await fixture.whenStable();
      },
      async absenden(wert: string) {
        betrag.value = wert;
        betrag.dispatchEvent(new Event('input'));
        seite.querySelector('form')!.dispatchEvent(new Event('submit'));
        await fixture.whenStable();
      },
    };
  }

  it('schlägt für das gewählte Jahr vor, was noch offen ist', async () => {
    const { betrag, waehle } = await oeffne();
    expect(betrag.value).toBe('20,00'); // vor 2026 wie bisher
    await waehle(1);
    expect(betrag.value).toBe('29,00');
  });

  it('richtet die Jahre nach dem Datum: Im Dezember zählt ein Beitrag für zwei', async () => {
    const { seite, betrag, waehle, setzeDatum } = await oeffne();
    const jahre = () => [...seite.querySelectorAll('option')].map((o) => o.textContent.trim());
    expect(jahre()).toEqual(['2025', '2026/2027']);
    await setzeDatum('30.11.2026');
    expect(jahre()).toEqual(['2025', '2026', '2027']);
    await waehle(2);
    expect(betrag.value).toBe('59,00');
    await setzeDatum('01.12.2026');
    expect(seite.querySelector('select')!.selectedOptions[0].textContent.trim()).toBe('2025');
  });

  it('nimmt nicht mehr, als noch offen ist', async () => {
    const { seite, waehle, absenden } = await oeffne();
    await waehle(1);
    await absenden('29,01');
    expect(speichern).not.toHaveBeenCalled();
    expect(seite.querySelector('.feld-fehler')!.textContent).toContain('Es sind nur noch 29,00');

    await absenden('10,00');
    expect(speichern).toHaveBeenCalledWith(expect.objectContaining({ jahr: 2026, betrag: 10 }));
  });
});

describe('Dialog für Notiz und Sperrliste', () => {
  it('speichert keinen leeren Text und bleibt bei einem Fehler mit der Eingabe offen', async () => {
    const close = vi.fn();
    let antwort = new Subject<void>();
    const speichern = vi.fn((_text: string) => (antwort = new Subject<void>()));
    TestBed.configureTestingModule({
      providers: [
        { provide: DialogRef, useValue: { close } },
        { provide: DIALOG_DATA, useValue: { titel: 'Notiz anlegen', label: 'Notiz', speichern } },
      ],
    });
    const fixture = TestBed.createComponent(EintragDialog);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const feld = seite.querySelector('textarea')!;
    const absenden = async (text: string) => {
      feld.value = text;
      feld.dispatchEvent(new Event('input'));
      seite.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
    };

    await absenden('   ');
    expect(speichern).not.toHaveBeenCalled();
    expect(seite.textContent).toContain('Bitte ausfüllen');

    await absenden('Ruft zurück');
    expect(speichern).toHaveBeenCalledWith('Ruft zurück');
    antwort.complete(); // fehlgeschlagen
    expect(close).not.toHaveBeenCalled();
    expect(feld.value).toBe('Ruft zurück');
  });
});
