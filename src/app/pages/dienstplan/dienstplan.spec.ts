import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dialog } from '@angular/cdk/dialog';
import { Router, provideRouter } from '@angular/router';
import { EMPTY, Subject, of } from 'rxjs';
import { MeldungService } from '../../shared/meldung';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { Sperre } from '../../core/models';
import { DienstplanService } from '../../core/services';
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
    await klicke(knopf(document.querySelector('app-verlassen-dialog')!, 'Änderungen speichern'));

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
