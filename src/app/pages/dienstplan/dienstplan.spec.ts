import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dialog } from '@angular/cdk/dialog';
import { Router, provideRouter } from '@angular/router';
import { EMPTY, Observable, Subject, of } from 'rxjs';
import { MeldungService } from '../../shared/meldung';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { Sperre, Termin } from '../../core/models';
import { DienstplanService, TerminService } from '../../core/services';
import { Dienstplan } from './dienstplan';

/** Heute ist der 10.12.2026, ein Donnerstag. Freitag ist die vierte Spalte. */
describe('Dienstplan', () => {
  let fixture: ComponentFixture<Dienstplan>;
  let seite: HTMLElement;
  let store: MockStore;

  async function oeffne(): Promise<void> {
    fixture = TestBed.createComponent(Dienstplan);
    seite = fixture.nativeElement;
    await fixture.whenStable();
  }

  async function klicke(element: Element | null | undefined): Promise<void> {
    (element as HTMLElement).click();
    await fixture.whenStable();
  }

  const knopf = (wurzel: ParentNode, text: string) =>
    [...wurzel.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text));
  const tag = (spalte: number) => seite.querySelectorAll('.tag')[spalte];
  const freitag = () => tag(3);
  const gestern = () => tag(1);
  const schalter = (spalte: Element) => [...spalte.querySelectorAll('button.schalter')];
  const gedrueckt = (spalte: Element) =>
    schalter(spalte).map((b) => b.getAttribute('aria-pressed') === 'true');
  const speichern = () => knopf(seite, 'Änderungen speichern');
  const dienst = () => store.dienste()['11.12.2026'];

  const inaktiv = (id: string) =>
    store.personen.update((alle) => alle.map((p) => (p.id === id ? { ...p, aktiv: false } : p)));

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    store = TestBed.inject(MockStore);
  });

  afterEach(() => TestBed.inject(Dialog).closeAll());

  it('kreuzt an, wechselt die Rezeption und speichert die ids', async () => {
    await oeffne();
    await klicke(schalter(freitag())[1]);
    const auswahl = freitag().querySelector('select')!;
    auswahl.value = 'p4';
    auswahl.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    await klicke(speichern());

    expect([...dienst().anwesend].sort()).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(dienst().rezeptionId).toBe('p4');
    expect(speichern()).toBeUndefined();
    expect(gedrueckt(freitag())).toEqual([true, true, true, true, false]);
  });

  it('übernimmt die vorige Woche nur in leere Tage, ohne Rezeption und ungespeichert', async () => {
    store.dienste.update(({ '17.12.2026': _, ...andere }) => ({
      ...andere,
      '18.12.2026': { anwesend: ['p5'], rezeptionId: 'p5' },
    }));
    inaktiv('p4');
    fixture = TestBed.createComponent(Dienstplan);
    fixture.componentRef.setInput('datum', '17.12.2026');
    seite = fixture.nativeElement;
    await fixture.whenStable();
    const davor = store.dienste()['10.12.2026']!.anwesend.filter((id) => id !== 'p4');
    const setze = vi.spyOn(TestBed.inject(DienstplanService), 'setzeDienst');
    await klicke(knopf(seite, 'Vorige Woche übernehmen'));

    expect(gedrueckt(tag(2)).filter(Boolean)).toHaveLength(davor.length);
    expect(tag(2).querySelector('select')!.value).toBe('');
    expect(setze).not.toHaveBeenCalled();
    await klicke(speichern());
    expect([...store.dienste()['17.12.2026']!.anwesend].sort()).toEqual([...davor].sort());
    expect(store.dienste()['18.12.2026']).toEqual({ anwesend: ['p5'], rezeptionId: 'p5' });
  });

  it('bietet das Übernehmen nicht an, wenn schon alles eingetragen ist', async () => {
    await oeffne();
    expect(knopf(seite, 'Vorige Woche übernehmen')).toBeUndefined();
  });

  it('behält nach einem Ausfall die Änderungen und speichert beim nächsten Versuch', async () => {
    await oeffne();
    const setze = vi
      .spyOn(TestBed.inject(DienstplanService), 'setzeDienst')
      .mockReturnValueOnce(EMPTY);
    await klicke(schalter(freitag())[1]);
    await klicke(speichern());

    expect(seite.querySelector('[role=alert]')!.textContent).toContain('Speichern fehlgeschlagen');
    expect(gedrueckt(freitag())[1]).toBe(true);
    expect(dienst().anwesend).not.toContain('p2');
    expect(fixture.componentInstance.darfVerlassen()).toBeInstanceOf(Promise);
    TestBed.inject(Dialog).closeAll();
    await fixture.whenStable();

    await klicke(speichern());
    expect(setze).toHaveBeenCalledTimes(2);
    expect(dienst().anwesend).toContain('p2');
    expect(fixture.componentInstance.darfVerlassen()).toBe(true);
  });

  it('verwirft nur den abgelehnten Tag, speichert die anderen und bleibt auf der Seite', async () => {
    await oeffne();
    const service = TestBed.inject(DienstplanService);
    const echt = service.setzeDienst.bind(service);
    const setze = vi
      .spyOn(service, 'setzeDienst')
      .mockImplementation((datum, vorher, neu) =>
        datum === '11.12.2026' ? of(false) : echt(datum, vorher, neu),
      );
    const samstag = () => tag(4);
    const vorher = [...store.dienste()['12.12.2026'].anwesend];
    await klicke(schalter(freitag())[1]);
    await klicke(schalter(samstag())[1]);

    // Die Woche wird gewechselt, die Änderungen behalten, was vorher zu sehen war.
    fixture.componentRef.setInput('datum', '17.12.2026');
    await fixture.whenStable();
    const verlassen = fixture.componentInstance.darfVerlassen();
    await fixture.whenStable();
    const frage = document.querySelector('app-verlassen-dialog')!;
    expect(frage.textContent).toContain('Änderungen an 2 Tagen sind noch nicht gespeichert.');
    await klicke(knopf(frage, 'Speichern'));

    expect(await verlassen).toBe(false);
    expect(setze.mock.calls.map(([datum, alt]) => [datum, alt?.anwesend])).toEqual([
      ['11.12.2026', ['p1', 'p3', 'p4']],
      ['12.12.2026', vorher],
    ]);
    expect(store.dienste()['12.12.2026'].anwesend).not.toEqual(vorher);
    expect(speichern()).toBeUndefined();
    expect(TestBed.inject(MeldungService).meldung()?.text).toEqual({
      satz: 'tagGeaendert',
      werte: { datum: '11.12.2026' },
    });
  });

  it('zeigt nach einem Ausfall beim Blättern einen Fehler statt der alten Spalten', async () => {
    await oeffne();
    await klicke(schalter(freitag())[1]);
    const list = vi.spyOn(TestBed.inject(DienstplanService), 'list').mockReturnValue(EMPTY);
    fixture.componentRef.setInput('datum', '17.12.2026');
    await fixture.whenStable();
    expect(seite.querySelector('.tag')).toBeNull();
    expect(seite.textContent).toContain('Das konnte nicht geladen werden.');
    expect(speichern()).toBeDefined();

    list.mockRestore();
    await klicke(knopf(seite, 'Noch einmal versuchen'));
    expect(seite.querySelectorAll('.tag').length).toBeGreaterThan(0);
  });

  it('lädt bei „Heute“ neu, auch wenn die Adresse gleich bleibt', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await oeffne();
    const list = vi.spyOn(TestBed.inject(DienstplanService), 'list');
    await klicke(knopf(seite, 'Heute'));
    expect(list).toHaveBeenCalled();
  });

  it('unterscheidet zwei Personen mit gleichem Namen', async () => {
    store.personen.update((alle) =>
      alle.map((p) => (p.id === 'p2' ? { ...p, name: 'Defne Duru' } : p)),
    );
    await oeffne();
    expect(gedrueckt(freitag()).slice(0, 2)).toEqual([true, false]);
    await klicke(schalter(freitag())[1]);
    await klicke(speichern());
    expect(dienst().anwesend).toEqual(['p1', 'p3', 'p4', 'p2']);
  });

  it('zeigt Inaktive bei alten Diensten, aber stellt sie nicht zur Auswahl', async () => {
    inaktiv('p5');
    await oeffne();
    // Gestern waren p1, p2 und p5 da.
    expect(seite.querySelector('.namen')!.textContent).toContain('Selin Arıkol');
    expect(gestern().textContent).toContain('3 von 5 da');
    expect(schalter(gestern())).toHaveLength(5);
    // Ab heute fehlt p5, auch bei „Alle da“.
    expect(schalter(freitag())).toHaveLength(4);
    expect(freitag().textContent).not.toContain('Selin Arıkol');
    await klicke(knopf(freitag(), 'Alle da'));
    expect(freitag().textContent).toContain('4 von 4 da');
  });

  it('verlässt die Seite mit „Nicht speichern“ ohne die Änderungen', async () => {
    await oeffne();
    const vorher = dienst();
    await klicke(schalter(freitag())[1]);
    const verlassen = fixture.componentInstance.darfVerlassen();
    await fixture.whenStable();
    const frage = document.querySelector('app-verlassen-dialog')!;
    expect(frage.textContent).toContain('Änderungen an 1 Tag sind noch nicht gespeichert.');
    await klicke(knopf(frage, 'Nicht speichern'));
    expect(await verlassen).toBe(true);
    expect(dienst()).toEqual(vorher);
  });

  it('macht „Zurücknehmen“ rückgängig, aber nicht über neue Änderungen hinweg', async () => {
    await oeffne();
    const meldung = TestBed.inject(MeldungService);
    await klicke(schalter(freitag())[1]);
    await klicke(knopf(seite, 'Zurücknehmen'));
    expect(gedrueckt(freitag())[1]).toBe(false);
    expect(meldung.meldung()?.text).toBe('Änderungen zurückgenommen');
    meldung.drueckeKnopf();
    await fixture.whenStable();
    expect(gedrueckt(freitag())[1]).toBe(true);

    await klicke(knopf(seite, 'Zurücknehmen'));
    await klicke(schalter(freitag())[4]);
    meldung.drueckeKnopf();
    await fixture.whenStable();
    expect(gedrueckt(freitag())).toEqual([true, false, true, true, true]);
  });

  it('nennt bis zu drei offene Tage nach Datum, darüber die Anzahl', async () => {
    await oeffne();
    const leiste = () => seite.querySelector('.speicherleiste')!.textContent.replace(/\s/g, ' ');
    await klicke(schalter(tag(4))[1]);
    await klicke(schalter(freitag())[1]);
    expect(leiste()).toContain('Nicht gespeichert: Fr., 11.12., Sa., 12.12.');

    fixture.componentRef.setInput('datum', '17.12.2026');
    await fixture.whenStable();
    await klicke(schalter(tag(2))[0]);
    await klicke(schalter(tag(3))[0]);
    expect(leiste()).toContain('Nicht gespeichert: 4 Tage');
  });

  it('weist auf eine fehlende Rezeption hin, speichert aber trotzdem', async () => {
    await oeffne();
    const hinweis = () => freitag().querySelector('.fehlt')!.textContent;
    const auswahl = freitag().querySelector('select')!;
    auswahl.value = 'p1';
    auswahl.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(hinweis()).not.toContain('Rezeption fehlt');

    auswahl.value = '';
    auswahl.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(hinweis()).toContain('Rezeption fehlt');
    await klicke(schalter(freitag())[1]);
    await klicke(speichern());
    expect(dienst().rezeptionId).toBe('');

    await klicke(knopf(freitag(), 'Tag leeren'));
    expect(hinweis()).not.toContain('Rezeption fehlt');
  });

  it('zeigt betroffene Termine vor dem Speichern im Dialog, danach führt ein Link hin', async () => {
    await oeffne();
    const heute = () => tag(2);
    for (const [i, da] of gedrueckt(heute()).entries()) {
      if (da) await klicke(schalter(heute())[i]);
    }
    expect(heute().querySelector('a.warnung')).toBeNull();
    await klicke(heute().querySelector('button.warnung'));
    const dialog = document.querySelector('app-betroffene-dialog')!;
    const geplant = store
      .termine()
      .filter((t) => t.datum === '10.12.2026' && t.status === 'Geplant');
    expect(dialog.querySelectorAll('li')).toHaveLength(geplant.length);
    expect(dialog.textContent).toContain(geplant[0].name);
    expect(dialog.textContent).toContain(geplant[0].von);
    await klicke(knopf(dialog, 'Schließen'));

    await klicke(speichern());
    expect(heute().querySelector('button.warnung')).toBeNull();
    expect(heute().querySelector('a.warnung')!.getAttribute('href')).toContain('/kalender');
  });

  it('setzt den Fokus nach dem Speichern auf die Überschrift der Woche', async () => {
    await oeffne();
    document.body.append(seite);
    await klicke(schalter(freitag())[1]);
    speichern()!.focus();
    await klicke(speichern());
    expect(document.activeElement).toBe(seite.querySelector('h1'));
  });

  describe('Sperren', () => {
    const dialog = () => document.querySelector<HTMLElement>('app-sperre-dialog');
    const absenden = () => klicke(dialog()!.querySelector('button[type=submit]'));
    const am = (datum: string) => store.sperren().find((s) => s.von === datum);
    const bearbeiten = () =>
      klicke(
        [...seite.querySelectorAll('tbody tr')]
          .find((z) => z.textContent.includes('11.12.2026'))!
          .querySelector('button'),
      );

    async function loesche(): Promise<void> {
      await klicke(knopf(dialog()!, 'Sperre löschen'));
      await klicke(knopf(document.querySelector('app-rueckfrage-dialog')!, 'Sperre löschen'));
    }

    async function legeAn(): Promise<void> {
      await klicke(knopf(seite, 'Sperre anlegen'));
      const von = dialog()!.querySelector('input:not([type=radio])') as HTMLInputElement;
      von.value = '11.12.2026';
      von.dispatchEvent(new Event('input'));
      await absenden();
    }

    it('legt an, ändert und löscht', async () => {
      await oeffne();
      await legeAn();
      expect(dialog()).toBeNull();
      expect(am('11.12.2026')).toBeDefined();

      await bearbeiten();
      const grund = dialog()!.querySelector('select')!;
      grund.value = 'Keine Termine';
      grund.dispatchEvent(new Event('change'));
      await absenden();
      expect(am('11.12.2026')!.grund).toBe('Keine Termine');

      await bearbeiten();
      await loesche();
      expect(dialog()).toBeNull();
      expect(am('11.12.2026')).toBeUndefined();
    });

    describe('mit Terminen in dieser Zeit', () => {
      const termin = (datum: string, von: string, status: Termin['status'] = 'Geplant') =>
        ({
          ...store.termine()[0],
          id: datum + von + status,
          datum,
          von,
          dauer: 30,
          status,
        }) as Termin;
      const hinweis = () => dialog()!.querySelector('.termine')!.textContent.trim();

      /** Der Dialog fragt erst nach einer kurzen Pause. */
      async function warte(): Promise<void> {
        await new Promise((weiter) => setTimeout(weiter, 350));
        await fixture.whenStable();
      }

      async function oeffneMit(antwort: Observable<Termin[]>) {
        await oeffne();
        const list = vi.spyOn(TestBed.inject(TerminService), 'list').mockReturnValue(antwort);
        await klicke(knopf(seite, 'Sperre anlegen'));
        await warte();
        return list;
      }

      it('nennt die Anzahl der geplanten, Speichern bleibt möglich', async () => {
        await oeffneMit(
          of([
            termin('10.12.2026', '09:00'),
            termin('10.12.2026', '11:00'),
            termin('10.12.2026', '12:00', 'Abgesagt'),
          ]),
        );
        expect(dialog()!.querySelector('select')!.value).toBe('Betriebsurlaub');
        expect(hinweis()).toBe('In dieser Zeit stehen schon 2 Termine. Sie bleiben bestehen.');
        await absenden();
        expect(am('10.12.2026')).toBeDefined();
      });

      it('sagt ohne Termine nichts', async () => {
        await oeffneMit(of([]));
        expect(hinweis()).toBe('');
      });

      it('zählt mit Uhrzeit nur, was sich überschneidet', async () => {
        await oeffneMit(of([termin('10.12.2026', '09:00'), termin('10.12.2026', '11:00')]));
        await klicke(dialog()!.querySelectorAll('input[type=radio]')[1]);
        const bis = dialog()!.querySelector<HTMLSelectElement>('#zeit-bis')!;
        bis.value = '11:00';
        bis.dispatchEvent(new Event('change'));
        await warte();
        expect(hinweis()).toBe('In dieser Zeit steht schon 1 Termin. Er bleibt bestehen.');
      });

      it('sagt bei einem Ausfall, dass es sich nicht prüfen ließ', async () => {
        await oeffneMit(EMPTY);
        expect(hinweis()).toBe('Ob in dieser Zeit Termine stehen, ließ sich nicht prüfen.');
      });

      it('zählt beim Bearbeiten nur neu betroffene und fragt höchstens ein Jahr voraus', async () => {
        await oeffne();
        await legeAn();
        const list = vi
          .spyOn(TestBed.inject(TerminService), 'list')
          .mockReturnValue(of([termin('11.12.2026', '09:00'), termin('12.12.2026', '10:00')]));
        await bearbeiten();
        await warte();
        expect(hinweis()).toBe('');

        const bis = dialog()!.querySelectorAll<HTMLInputElement>('input:not([type=radio])')[1];
        bis.value = '31.12.2029';
        bis.dispatchEvent(new Event('input'));
        await warte();
        expect(hinweis()).toContain('steht schon 1 Termin');
        expect(list.mock.lastCall!.slice(0, 2)).toEqual(['11.12.2026', '10.12.2027']);
      });
    });

    it('lädt nach „Abbrechen“ neu', async () => {
      await oeffne();
      await legeAn();
      const list = vi.spyOn(TestBed.inject(DienstplanService), 'list');
      await bearbeiten();
      await klicke(knopf(dialog()!, 'Abbrechen'));
      expect(list).toHaveBeenCalled();
    });

    it('schließt erst, wenn gespeichert oder gelöscht ist, und speichert nur einmal', async () => {
      await oeffne();
      const service = TestBed.inject(DienstplanService);
      let antwort = new Subject<Sperre>();
      const anlegen = vi
        .spyOn(service, 'sperreAnlegen')
        .mockImplementation(() => (antwort = new Subject<Sperre>()));
      await legeAn();
      await absenden();
      expect(anlegen).toHaveBeenCalledTimes(1);
      expect(dialog()).not.toBeNull();

      antwort.complete(); // Ausfall
      await fixture.whenStable();
      await absenden();
      expect(anlegen).toHaveBeenCalledTimes(2);
      antwort.next({ ...anlegen.mock.calls[1][0], id: 'neu' });
      antwort.complete();
      await fixture.whenStable();
      expect(dialog()).toBeNull();

      anlegen.mockRestore();
      await legeAn();
      vi.spyOn(service, 'sperreLoeschen').mockReturnValue(EMPTY);
      await bearbeiten();
      await loesche();
      expect(dialog()).not.toBeNull();
    });
  });
});
