import { TestBed } from '@angular/core/testing';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { EMPTY, Observable, Subject, of } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { Payment, Personenangaben, StammdatenAenderung, Teammitglied } from '../../core/models';
import { MemberService } from '../../core/services';
import { MeldungService } from '../../shared/meldung';
import { BeratungDialog, StammdatenDialog, ZahlungDialog } from './dialoge';

/** Hintergrund und Tasten gibt es ohne echtes Fenster nicht. */
const DIALOG_REF = { backdropClick: EMPTY, keydownEvents: EMPTY };

describe('Dialoge der Akte', () => {
  const close = vi.fn();

  async function oeffne(speichern: () => Observable<void>, team?: Teammitglied[]) {
    TestBed.configureTestingModule({
      providers: [
        provideMockServices(),
        { provide: DialogRef, useValue: { ...DIALOG_REF, close } },
        { provide: DIALOG_DATA, useValue: { speichern } },
      ],
    });
    if (team) vi.spyOn(TestBed.inject(MemberService), 'berater').mockReturnValue(of(team));
    const fixture = TestBed.createComponent(BeratungDialog);
    await fixture.whenStable();
    return fixture;
  }

  it('bleibt bei einem Fehler offen und schickt nichts doppelt', async () => {
    let antwort = new Subject<void>();
    const speichern = vi.fn(() => (antwort = new Subject<void>()));
    const { nativeElement } = await oeffne(speichern);
    for (const id of ['thema', 'berater']) {
      const auswahl = nativeElement.querySelector(`#${id}`);
      auswahl.selectedIndex = 1;
      auswahl.dispatchEvent(new Event('change'));
    }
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

  it('verlangt eine Person, wenn man selbst nicht im Dienstplan steht', async () => {
    const speichern = vi.fn(() => new Subject<void>());
    const fixture = await oeffne(speichern, [{ id: 'x', name: 'Test Muster', imDienstplan: true }]);
    const seite: HTMLElement = fixture.nativeElement;
    expect(seite.querySelector<HTMLSelectElement>('#berater')!.value).toBe('');
    seite.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(speichern).not.toHaveBeenCalled();
    expect(seite.querySelector('.feld-fehler')!.textContent).toContain('Bitte wählen');
    expect(seite.querySelector('#berater')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('wählt kein Thema vor und verlangt eines', async () => {
    const speichern = vi.fn(() => new Subject<void>());
    const fixture = await oeffne(speichern);
    const thema = fixture.nativeElement.querySelector('#thema');
    expect(thema.value).toBe('');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(speichern).not.toHaveBeenCalled();
    expect(thema.getAttribute('aria-describedby')).toBe('thema-fehler');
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

  async function oeffne(beratungen: { datum: string }[] = []) {
    speichern.mockClear();
    const zahlungen: Payment[] = [{ jahr: 2026, datum: '01.03.2026', betrag: 30, art: 'Bar' }];
    const member = { year: 2025, seit: '01.06.2025', marks: { 2026: 'teilweise' }, beratungen };
    TestBed.configureTestingModule({
      providers: [
        provideMockServices(),
        { provide: DialogRef, useValue: { ...DIALOG_REF, close: vi.fn() } },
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

  it('beginnt mit dem angefangenen Jahr und schlägt vor, was noch offen ist', async () => {
    const { betrag, waehle } = await oeffne();
    expect(betrag.value).toBe('29,00');
    await waehle(0);
    expect(betrag.value).toBe('20,00'); // vor 2026 wie bisher
  });

  it('lässt einen getippten Betrag beim Wechsel des Jahres stehen und prüft ihn neu', async () => {
    const { seite, betrag, waehle, absenden } = await oeffne();
    await waehle(0);
    await absenden('30');
    speichern.mockClear();
    await waehle(1);
    expect(betrag.value).toBe('30');
    expect(seite.querySelector('.feld-fehler')!.textContent).toContain('Es sind nur noch 29,00');
    await waehle(0);
    expect(betrag.value).toBe('30');
    expect(seite.querySelector('.feld-fehler')).toBeNull();
  });

  it('richtet die Jahre nach dem Datum: Im Dezember zählt ein Beitrag für zwei', async () => {
    const { seite, betrag, waehle, setzeDatum } = await oeffne();
    const jahre = () => [...seite.querySelectorAll('option')].map((o) => o.textContent.trim());
    // Vor 2026 ist der Beitrag nicht bekannt, dort steht nur das Jahr.
    expect(jahre()).toEqual(['2025', expect.stringMatching(/^2026\/2027 · noch 29,00\s€ offen$/)]);
    await setzeDatum('30.11.2026');
    expect(jahre()).toEqual([
      '2025',
      expect.stringMatching(/^2026 · noch 29,00\s€ offen$/),
      expect.stringMatching(/^2027 · noch 59,00\s€ offen$/),
    ]);
    await waehle(2);
    expect(betrag.value).toBe('59,00');
    await setzeDatum('01.12.2026');
    expect(seite.querySelector('select')!.selectedOptions[0].textContent).toContain('2026/2027');
  });

  it('erklärt beim betroffenen Jahr, warum nach einer Beratung jedes extra kostet', async () => {
    const { seite, waehle, setzeDatum } = await oeffne([{ datum: '07.10.2026' }]);
    const jahre = [...seite.querySelectorAll('option')].map((o) =>
      o.textContent.trim().slice(0, 9),
    );
    expect(jahre).toEqual(['2025', '2026 · no', '2027 · no']);
    await waehle(0);
    expect(seite.textContent).not.toContain('gab es schon eine Beratung');
    await waehle(1);
    expect(seite.textContent).toContain('2026 gab es schon eine Beratung');
    await setzeDatum('30.11.2026');
    expect(seite.textContent).not.toContain('gab es schon eine Beratung');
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

describe('Dialog „Stammdaten“', () => {
  const speichern = vi.fn((_neu: StammdatenAenderung) => new Subject<void>());

  async function speichereMit(person: Personenangaben | null) {
    speichern.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideMockServices(),
        { provide: DialogRef, useValue: { ...DIALOG_REF, close: vi.fn() } },
        {
          provide: DIALOG_DATA,
          useFactory: () => ({
            speichern,
            person,
            detail: TestBed.inject(MockStore).start[0].detail,
          }),
        },
      ],
    });
    const fixture = TestBed.createComponent(StammdatenDialog);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('schickt Name und Geburtsdatum nur mit, wenn man sie ändern darf', async () => {
    const person = { vorname: ' Test ', nachname: 'Muster', geburt: '1.2.1980' };
    await speichereMit(person);
    expect(speichern.mock.calls[0][0]).toMatchObject({
      vorname: 'Test',
      nachname: 'Muster',
      geburt: '01.02.1980',
    });
  });

  it('lässt ohne das Recht beides weg', async () => {
    await speichereMit(null);
    expect(speichern.mock.calls[0][0]).not.toHaveProperty('vorname');
    expect(speichern.mock.calls[0][0]).not.toHaveProperty('geburt');
  });

  it('speichert keinen leeren Namen', async () => {
    await speichereMit({ vorname: 'Test', nachname: ' ', geburt: '01.02.1980' });
    expect(speichern).not.toHaveBeenCalled();
  });
});
