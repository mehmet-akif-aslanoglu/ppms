import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dialog } from '@angular/cdk/dialog';
import { Router, provideRouter } from '@angular/router';
import { EMPTY, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { Termin } from '../../core/models';
import { AuthService, LeistungService, MemberService, TerminService } from '../../core/services';
import { MeldungService } from '../../shared/meldung';
import { Kalender, LetzteAnsicht } from './kalender';
import { TerminEntwurf } from './termin-entwurf';

/** Heute ist der 10.12.2026. */
describe('Kalender', () => {
  let fixture: ComponentFixture<Kalender>;
  let seite: HTMLElement;
  let store: MockStore;

  async function oeffne(werte: Record<string, string> = {}): Promise<void> {
    fixture = TestBed.createComponent(Kalender);
    for (const [name, wert] of Object.entries(werte)) fixture.componentRef.setInput(name, wert);
    seite = fixture.nativeElement;
    await fixture.whenStable();
  }

  async function klicke(element: Element | null | undefined): Promise<void> {
    (element as HTMLElement).click();
    await fixture.whenStable();
  }

  async function setze(feld: Element, wert: string, ereignis = 'change'): Promise<void> {
    (feld as HTMLInputElement).value = wert;
    feld.dispatchEvent(new Event(ereignis, { bubbles: true }));
    await fixture.whenStable();
  }

  const dialog = () => document.querySelector<HTMLElement>('app-termin-dialog');
  const feld = <T extends Element = HTMLSelectElement>(wahl: string) =>
    dialog()!.querySelector<T & Element>(wahl)!;
  const warnung = () => document.querySelector<HTMLElement>('app-rueckfrage-dialog');
  const absenden = () => klicke(feld('button[type=submit]'));
  /** Wählt den Eintrag mit diesem Text. */
  async function waehle(id: string, text: string): Promise<void> {
    const auswahl = feld(`#${id}`);
    const option = [...auswahl.options].find((o) => o.textContent.trim() === text)!;
    await setze(auswahl, option.value);
  }
  const gewaehlt = (id: string) => feld(`#${id}`).selectedOptions[0]?.textContent.trim();
  const termin = (name: string) => store.termine().find((t) => t.name === name)!;
  const knopf = (wurzel: ParentNode, text: string) =>
    [...wurzel.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
  const block = (name: string) =>
    [...seite.querySelectorAll<HTMLButtonElement>('button.termin, button.zeile')].find((b) =>
      b.textContent.includes(name),
    )!;

  /** Klickt im Raster auf 16:00 unter „Allgemein“ und trägt den Namen ein. */
  async function neuerTermin(name: string): Promise<void> {
    const frei = [...seite.querySelector('.spalte')!.querySelectorAll('button.frei')];
    await klicke(frei.find((b) => b.textContent.trim() === '16:00'));
    await setze(feld('input'), name, 'input');
  }

  const inaktiv = (id: string) =>
    store.personen.update((alle) => alle.map((p) => (p.id === id ? { ...p, aktiv: false } : p)));

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    store = TestBed.inject(MockStore);
  });

  afterEach(() => TestBed.inject(Dialog).closeAll());

  it('legt einen Termin an, verschiebt ihn und sagt ihn ab', async () => {
    await oeffne();
    await neuerTermin('Test Muster');
    expect(gewaehlt('von')).toBe('16:00');
    await absenden();
    expect(dialog()).toBeNull();
    expect(termin('Test Muster')).toMatchObject({ von: '16:00', beraterId: '', mitgliedNr: '' });

    await klicke(block('Test Muster'));
    await waehle('von', '16:30');
    await waehle('berater', 'Defne Duru');
    await absenden();
    expect(termin('Test Muster')).toMatchObject({ von: '16:30', beraterId: 'p1' });

    await klicke(block('Test Muster'));
    await klicke(feld('.absagen'));
    const frage = document.querySelector('app-rueckfrage-dialog')!;
    await klicke(frage.querySelector('button[type=submit]'));
    expect(termin('Test Muster').status).toBe('Abgesagt');
    expect(block('Test Muster')).toBeUndefined();
  });

  it('legt bei einem Doppelklick nur einen Termin an und erlaubt nach null einen neuen Versuch', async () => {
    await oeffne();
    let antwort = new Subject<Termin | null>();
    const create = vi
      .spyOn(TestBed.inject(TerminService), 'create')
      .mockImplementation(() => (antwort = new Subject<Termin | null>()));
    await neuerTermin('Test Muster');
    await absenden();
    await absenden();
    expect(create).toHaveBeenCalledTimes(1);

    antwort.next(null);
    antwort.complete();
    await fixture.whenStable();
    expect(dialog()).not.toBeNull();
    expect(TestBed.inject(MeldungService).meldung()?.text).toBe('Diese Zeit wurde gerade vergeben');
    await absenden();
    expect(create).toHaveBeenCalledTimes(2);
  });

  it('lädt die freien Zeiten nach einem Ausfall noch einmal', async () => {
    await oeffne();
    const list = vi.spyOn(TestBed.inject(TerminService), 'list').mockReturnValueOnce(EMPTY);
    const frei = [...seite.querySelector('.spalte')!.querySelectorAll('button.frei')];
    await klicke(frei.find((b) => b.textContent.trim() === '16:00'));
    expect(feld('#von').options).toHaveLength(1);
    await setze(feld('input'), 'Test Muster', 'input');
    expect(list).toHaveBeenCalledTimes(2);
    expect(gewaehlt('von')).toBe('16:00');
    await absenden();
    expect(termin('Test Muster').von).toBe('16:00');
  });

  it('behält bei einem veralteten Termin die Eingaben und lädt nach „Abbrechen“ neu', async () => {
    await oeffne();
    const service = TestBed.inject(TerminService);
    const update = vi.spyOn(service, 'update').mockReturnValue(EMPTY); // 409
    const list = vi.spyOn(service, 'list');
    await klicke(block('Mert Probe'));
    await setze(feld('textarea'), 'Meine Notiz', 'input');
    await absenden();
    expect(update.mock.calls[0][0].name).toContain('Mert Probe');
    expect(feld<HTMLTextAreaElement>('textarea').value).toBe('Meine Notiz');

    list.mockClear();
    await klicke(knopf(dialog()!, 'Abbrechen'));
    expect(list).toHaveBeenCalled();
  });

  it('sagt klar, dass ein inzwischen geänderter Termin noch gilt, und lädt neu', async () => {
    await oeffne();
    const service = TestBed.inject(TerminService);
    const absagen = vi.spyOn(service, 'absagen').mockReturnValue(of(null));
    const list = vi.spyOn(service, 'list');
    await klicke(block('Mert Probe'));
    await klicke(feld('.absagen'));
    list.mockClear();
    await klicke(
      document.querySelector('app-rueckfrage-dialog')!.querySelector('button[type=submit]'),
    );
    expect(absagen.mock.calls[0][0].name).toContain('Mert Probe');
    expect(TestBed.inject(MeldungService).meldung()?.text).toContain('ist nicht abgesagt');
    expect(list).toHaveBeenCalled();
  });

  it('legt nach einem Ausfall nicht doppelt an, ohne Ausfall schon', async () => {
    await oeffne();
    const service = TestBed.inject(TerminService);
    const echt = service.create.bind(service);
    // Gespeichert, aber die Antwort kommt nicht an.
    const create = vi.spyOn(service, 'create').mockImplementationOnce((neu) => {
      echt(neu).subscribe();
      return EMPTY;
    });
    const anzahl = () => store.termine().filter((t) => t.name === 'Test Muster').length;
    await neuerTermin('Test Muster');
    await absenden();
    expect(dialog()).not.toBeNull();
    await absenden();
    expect(dialog()).toBeNull();
    expect(create).toHaveBeenCalledTimes(1);
    expect(anzahl()).toBe(1);

    // Absichtlich noch einmal: Zuerst kommt die Warnung.
    await neuerTermin(' test muster');
    await absenden();
    expect(warnung()!.textContent).toContain('schon einen Termin von 16:00 bis');
    expect(anzahl()).toBe(1);
    await klicke(knopf(warnung()!, 'Zurück'));
    expect(dialog()).not.toBeNull();
    expect(anzahl()).toBe(1);
    await absenden();
    await klicke(knopf(warnung()!, 'Trotzdem anlegen'));
    expect(dialog()).toBeNull();
    expect(store.termine().filter((t) => t.name === 'test muster').length).toBe(1);
  });

  it('warnt nicht, wenn die Person nur zu einer anderen Zeit einen Termin hat', async () => {
    await oeffne();
    await neuerTermin('Test Muster');
    await absenden();
    store.termine.update((alle) =>
      alle.map((t) => (t.name === 'Test Muster' ? { ...t, von: '15:00' } : t)),
    );
    await neuerTermin('Test Muster');
    await absenden();
    expect(warnung()).toBeNull();
    expect(dialog()).toBeNull();
  });

  const melde = () => firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
  const schliesse = async () => {
    TestBed.inject(Dialog).openDialogs[0].close();
    await fixture.whenStable();
  };
  const name = () => feld<HTMLInputElement>('input').value;

  it('behält die Eingaben nach einem Klick daneben, nicht nach „Abbrechen“', async () => {
    await melde();
    await oeffne();
    await neuerTermin('Test Muster');
    await setze(feld('#notiz'), 'Bringt Unterlagen', 'input');
    document.querySelector<HTMLElement>('.dialog-hintergrund')!.click();
    await fixture.whenStable();
    expect(dialog()).toBeNull();

    // Eine andere Zeit angeklickt: Die Person bleibt, die neue Zeit gilt.
    const frei = [...seite.querySelector('.spalte')!.querySelectorAll('button.frei')];
    await klicke(frei.find((b) => b.textContent.trim() === '15:00'));
    expect(name()).toBe('Test Muster');
    expect(feld<HTMLTextAreaElement>('#notiz').value).toBe('Bringt Unterlagen');
    expect(gewaehlt('von')).toContain('15:00');
    expect(dialog()!.textContent).toContain('Die Eingaben von vorher sind noch da.');

    await klicke(knopf(dialog()!, 'Abbrechen'));
    await klicke(frei.find((b) => b.textContent.trim() === '15:00'));
    expect(name()).toBe('');
  });

  it('verwirft die Eingaben auf Wunsch und nach dem Speichern', async () => {
    await melde();
    await oeffne();
    await neuerTermin('Test Muster');
    await schliesse();
    await neuerTermin('Test Muster');
    await klicke(knopf(dialog()!, 'Verwerfen'));
    expect(name()).toBe('');
    expect(gewaehlt('von')).toContain('16:00');
    await setze(feld('input'), 'Test Muster', 'input');
    await absenden();
    expect(termin('Test Muster').von).toBe('16:00');
    await klicke([...seite.querySelectorAll('button.frei:not(:disabled)')][0]);
    expect(name()).toBe('');
  });

  it('stellt alte Eingaben nicht über einen inzwischen geänderten Termin', async () => {
    await melde();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await oeffne();
    await neuerTermin('Test Muster');
    await absenden();
    await klicke(block('Test Muster'));
    await setze(feld('#notiz'), 'Meine Notiz', 'input');
    await schliesse();
    await klicke(block('Test Muster'));
    expect(feld<HTMLTextAreaElement>('#notiz').value).toBe('Meine Notiz');
    await schliesse();

    store.termine.update((alle) =>
      alle.map((t) => (t.name === 'Test Muster' ? { ...t, notiz: 'Von jemand anderem' } : t)),
    );
    await klicke(knopf(seite, 'Heute'));
    await klicke(block('Test Muster'));
    expect(feld<HTMLTextAreaElement>('#notiz').value).toBe('Von jemand anderem');
  });

  it('vergisst die Eingaben beim Abmelden', async () => {
    await melde();
    await oeffne();
    await neuerTermin('Test Muster');
    await schliesse();
    const entwurf = TestBed.inject(TerminEntwurf);
    expect(entwurf.wert).not.toBeNull();
    await firstValueFrom(TestBed.inject(AuthService).logout(), { defaultValue: null });
    await fixture.whenStable();
    expect(entwurf.wert).toBeNull();
  });

  it('nimmt Termine höchstens 1 Jahr voraus', async () => {
    await oeffne();
    await neuerTermin('Test Muster');
    const datum = [...dialog()!.querySelectorAll('input')].find((i) => i.value === '10.12.2026')!;
    await setze(datum, '11.12.2027', 'input');
    await absenden();
    expect(dialog()!.textContent).toContain('Das Datum darf nicht nach dem 10.12.2027 liegen');
  });

  it('holt von selbst, was andere geändert haben, aber nicht hinter einem Dialog', async () => {
    await oeffne();
    const list = vi.spyOn(TestBed.inject(TerminService), 'list');
    const zurueck = async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await fixture.whenStable();
    };
    const erster = store.termine().find((t) => t.datum === '10.12.2026' && !t.mitgliedNr)!;
    store.termine.update((alle) => [...alle, { ...erster, id: 'neu', name: 'Von Anderen' }]);
    await zurueck();
    expect(seite.textContent).toContain('Von Anderen');

    // Bei einem Ausfall bleibt alles stehen.
    list.mockReturnValueOnce(EMPTY);
    await zurueck();
    expect(seite.textContent).toContain('Von Anderen');
    expect(seite.textContent).not.toContain('Das konnte nicht geladen werden.');

    await neuerTermin('Test Muster');
    list.mockClear();
    await zurueck();
    expect(list).not.toHaveBeenCalled();
  });

  it('zeigt nach einem Ausfall beim Blättern keinen leeren Tag', async () => {
    await oeffne();
    const list = vi.spyOn(TestBed.inject(TerminService), 'list').mockReturnValue(EMPTY);
    fixture.componentRef.setInput('datum', '15.12.2026');
    await fixture.whenStable();
    expect(seite.querySelector('app-raster, app-termin-liste')).toBeNull();
    expect(seite.textContent).toContain('Das konnte nicht geladen werden.');

    list.mockRestore();
    await klicke(knopf(seite, 'Noch einmal versuchen'));
    expect(block('Erdal Kırsoy')).toBeDefined();
  });

  it('lädt nach einem Ausfall auch die Namen der Leistungen', async () => {
    const list = vi.spyOn(TestBed.inject(LeistungService), 'list').mockReturnValue(EMPTY);
    await oeffne();
    expect(seite.textContent).toContain('Das konnte nicht geladen werden.');

    list.mockRestore();
    await klicke(knopf(seite, 'Noch einmal versuchen'));
    expect(seite.textContent).toContain('Pensionsanträge');
  });

  it('lädt bei „Heute“ neu, auch wenn die Adresse gleich bleibt', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await oeffne();
    const list = vi.spyOn(TestBed.inject(TerminService), 'list');
    await klicke(knopf(seite, 'Heute'));
    expect(list).toHaveBeenCalled();
  });

  it('nennt beim Mitglied die Nummer und zeigt alle Treffer', async () => {
    await oeffne();
    const members = TestBed.inject(MemberService);
    const [einer] = await firstValueFrom(members.search('Kırsoy'));
    // Acht gleich heißende: Mehr liefert der Dienst nicht.
    const alle = Array.from({ length: 8 }, (_, i) => ({ ...einer, num: einer.num + i }));
    vi.spyOn(members, 'search').mockReturnValue(of(alle));
    await neuerTermin('Erdal');
    const treffer = dialog()!.querySelectorAll('app-mitglied-suche li');
    expect(treffer).toHaveLength(8);
    await klicke(treffer[7]);
    expect(feld('.gewaehlt').textContent).toContain(`${einer.year} ${einer.num + 7}`);
  });

  it('warnt beim Anlegen vor einer Sperre und vor vielen versäumten Terminen, mehr nicht', async () => {
    await oeffne();
    const waehleMitglied = async (name: string) => {
      await neuerTermin(name);
      await klicke(dialog()!.querySelector('app-mitglied-suche li'));
    };
    const hinweise = () => [...dialog()!.querySelectorAll('.warnung')].map((h) => h.textContent);
    await waehleMitglied('Gizem');
    expect(hinweise()).toHaveLength(1);
    expect(hinweise()[0]).toContain('Auf der Sperrliste');
    await absenden();
    expect(termin('Gizem Kırdal')).toBeDefined();
    expect(dialog()).toBeNull();

    await waehleMitglied('Cenk');
    expect(hinweise()).toHaveLength(1);
    expect(hinweise()[0]).toContain('3-mal');
    await klicke(knopf(dialog()!, 'Abbrechen'));
    await waehleMitglied('Erdal');
    expect(hinweise()).toEqual([]);
  });

  it('lässt im Termin-Fenster eintragen, ob jemand gekommen ist, sobald er begonnen hat', async () => {
    await oeffne();
    await klicke(block('Mert Probe')); // 10:20
    await klicke(knopf(dialog()!, 'Nicht erschienen'));
    expect(termin('Mert Probe').anwesenheit).toBe('Nicht erschienen');
    // Danach lässt sich der Termin noch ganz normal speichern.
    await setze(feld('#notiz'), 'Angerufen', 'input');
    await absenden();
    expect(termin('Mert Probe')).toMatchObject({
      notiz: 'Angerufen',
      anwesenheit: 'Nicht erschienen',
    });

    const spaeter = store.termine().find((t) => t.datum === '10.12.2026' && t.von === '15:00')!;
    await klicke(block(spaeter.name));
    expect(dialog()!.querySelector('app-anwesenheit')).toBeNull();
  });

  it('filtert nach der id in der Adresse, auch bei zwei gleichen Namen', async () => {
    store.personen.update((alle) =>
      alle.map((p) => (p.id === 'p3' ? { ...p, name: 'Taner Kumsal' } : p)),
    );
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await oeffne({ ansicht: 'liste' });
    const zeilen = () => seite.querySelectorAll('button.zeile').length;
    const alle = zeilen();

    await setze(seite.querySelector('select')!, 'p2');
    expect(navigate.mock.calls[0][1]?.queryParams).toEqual({ berater: 'p2' });
    fixture.componentRef.setInput('berater', 'p2');
    await fixture.whenStable();
    // Nur Taner (p2), nicht die gleich heißende Person p3: 15.12. hat p2 einen Termin.
    expect(zeilen()).toBe(1);
    expect(seite.querySelector('select')!.value).toBe('p2');

    fixture.componentRef.setInput('berater', 'gibt-es-nicht');
    await fixture.whenStable();
    expect(zeilen()).toBe(alle);
  });

  it('behält bei einem alten Termin die inaktive Person', async () => {
    inaktiv('p2');
    await oeffne({ datum: '15.12.2026' });
    // Die eigene Spalte bleibt, „da“ zählt aber nur die Aktiven.
    expect(seite.querySelector('.kopf')!.textContent).toContain('Taner Kumsal');
    await klicke(block('Erdal Kırsoy'));
    expect(gewaehlt('berater')).toBe('Taner Kumsal');
    await setze(feld('textarea'), 'Neue Notiz', 'input');
    await absenden();
    expect(dialog()).toBeNull();
    expect(store.termine().find((t) => t.notiz === 'Neue Notiz')?.beraterId).toBe('p2');

    await klicke(block('Aylin') ?? seite.querySelector('button.frei:not(:disabled)'));
    const namen = [...feld('#berater').options].map((o) => o.textContent.trim());
    expect(namen).not.toContain('Taner Kumsal');
  });

  it('zählt an vergangenen Tagen nie mehr Anwesende als Personen', async () => {
    inaktiv('p5');
    await oeffne({ datum: '09.12.2026', ansicht: 'woche' });
    expect(seite.querySelector('.kopf')!.textContent).toContain('3 von 5 da');
  });

  it('lädt nach einem Fehler beim nächsten Blättern wieder', async () => {
    vi.spyOn(TestBed.inject(TerminService), 'list').mockReturnValueOnce(
      throwError(() => new Error('Ausfall')),
    );
    await oeffne();
    expect(block('Mert Probe')).toBeUndefined();
    fixture.componentRef.setInput('ansicht', 'liste');
    await fixture.whenStable();
    expect(block('Mert Probe')).toBeDefined();
  });

  const taste = async (key: string) => {
    feld('input').dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
  };
  const datumsfeld = () =>
    [...dialog()!.querySelectorAll('input')].find((i) => /\d{4}$/.test(i.value))!;
  const zeitgruppen = () =>
    [...dialog()!.querySelectorAll('#von optgroup')].map((g) => ({
      titel: (g as HTMLOptGroupElement).label,
      zeiten: [...g.children].map((o) => o.textContent!.trim()),
    }));
  const meldung = () => TestBed.inject(MeldungService).meldung();

  it('speichert mit Enter im Namensfeld nichts und wählt mit Pfeil und Enter ein Mitglied', async () => {
    await oeffne();
    const create = vi.spyOn(TestBed.inject(TerminService), 'create');
    await neuerTermin('kir');
    await taste('Enter');
    expect(dialog()).not.toBeNull();
    expect(create).not.toHaveBeenCalled();

    await taste('ArrowDown');
    await taste('Enter');
    expect(feld('.gewaehlt').textContent).toContain('K');
    expect(document.activeElement).toBe(feld('#leistung'));
    expect(create).not.toHaveBeenCalled();

    const loesen = feld<HTMLButtonElement>('[aria-label="Andere Person wählen"]');
    loesen.focus();
    await klicke(loesen);
    expect(document.activeElement).toBe(feld('app-mitglied-suche input'));
  });

  it('sagt, wenn der Name kein Mitglied ist', async () => {
    await oeffne();
    await neuerTermin('Test Muster');
    expect(dialog()!.textContent).toContain('Kein Mitglied gefunden.');
  });

  it('beginnt beim Bearbeiten auf dem Namen, nicht auf der Leistung', async () => {
    await oeffne();
    const mitglied = store.termine().find((t) => t.datum === '10.12.2026' && t.mitgliedNr)!;
    await klicke(block(mitglied.name));
    await vi.waitFor(() => expect(document.activeElement).toBe(feld('.wer')));
  });

  it('ordnet die Uhrzeiten nach dem Tag, vergangene stehen ganz hinten', async () => {
    await oeffne();
    await neuerTermin('Test Muster');
    const heute = zeitgruppen();
    expect(heute.map((g) => g.titel)).toEqual([
      'Öffnungszeit',
      'Nach der Öffnungszeit',
      'Schon vorbei',
    ]);
    expect(heute[2].zeiten).toContain('09:20');
    const alle = heute.flatMap((g) => g.zeiten);
    expect(alle.indexOf('14:00')).toBeGreaterThan(alle.indexOf('12:40'));

    await setze(datumsfeld(), '17.12.2026', 'input');
    expect(zeitgruppen().map((g) => g.titel)).toEqual([
      'Vor der Öffnungszeit',
      'Öffnungszeit',
      'Nach der Öffnungszeit',
    ]);
    await setze(datumsfeld(), '14.12.2026', 'input');
    expect(zeitgruppen().map((g) => g.titel)).toEqual(['Außerhalb der Öffnungszeiten']);
  });

  it('nennt den Wochentag und den Grund einer Sperre', async () => {
    await oeffne();
    await neuerTermin('Test Muster');
    expect(dialog()!.textContent).toContain('Donnerstag');
    await setze(datumsfeld(), '13.12.2026', 'input');
    expect(dialog()!.textContent).toContain('Sonntag, geschlossen');
    await setze(datumsfeld(), '25.12.2026', 'input');
    expect(feld('#von-fehler').textContent).toBe(
      'Feiertag, Christtag: An diesem Tag sind keine Termine möglich',
    );
  });

  it('meldet eine volle Zeit zuerst ruhig und erst nach „Speichern“ als Fehler', async () => {
    await oeffne();
    const frei = [...seite.querySelector('.spalte')!.querySelectorAll('button.frei')];
    await klicke(frei.find((b) => b.textContent.trim() === '10:00'));
    expect(feld('#von-hinweis').textContent).toContain(
      '10:00 ist schon voll. Nächste freie Zeit: 10:30',
    );
    expect(feld('#von').getAttribute('aria-invalid')).toBeNull();
    await absenden();
    expect(feld('#von-fehler').textContent).toContain('Die gewählte Zeit ist nicht frei');
  });

  it('fragt nicht mehr, ob jemand gekommen ist, wenn der Termin auf später verschoben ist', async () => {
    await oeffne();
    await klicke(block('Mert Probe')); // 10:20
    expect(dialog()!.querySelector('app-anwesenheit')).not.toBeNull();
    await setze(datumsfeld(), '18.12.2026', 'input');
    expect(dialog()!.querySelector('app-anwesenheit')).toBeNull();
  });

  it('nennt nach dem Verschieben Tag und Zeit und nimmt es auf Wunsch zurück', async () => {
    await oeffne();
    await neuerTermin('Test Muster');
    await absenden();
    expect(meldung()).toMatchObject({
      text: { werte: { tag: 'Do., 10.12.', zeit: '16:00', name: 'Test Muster' } },
    });
    expect(meldung()!.knopf).toBeUndefined();

    await klicke(block('Test Muster'));
    await setze(datumsfeld(), '17.12.2026', 'input');
    await waehle('von', '15:00');
    await absenden();
    expect(termin('Test Muster')).toMatchObject({ datum: '17.12.2026', von: '15:00' });
    expect(block('Test Muster')).toBeUndefined();
    expect(meldung()!.knopf!.text).toBe('Rückgängig');

    TestBed.inject(MeldungService).drueckeKnopf();
    await fixture.whenStable();
    expect(termin('Test Muster')).toMatchObject({ datum: '10.12.2026', von: '16:00' });
    expect(meldung()!.text).toBe('Änderung zurückgenommen');
    // Der Kalender hat von selbst neu geladen.
    expect(block('Test Muster')).toBeDefined();
  });

  it('bietet „Rückgängig“ nicht an, wenn nur die Notiz neu ist oder „Erschienen“ verloren ginge', async () => {
    await oeffne();
    await klicke(block('Mert Probe'));
    await setze(feld('#notiz'), 'Angerufen', 'input');
    await absenden();
    expect(meldung()!.knopf).toBeUndefined();

    await klicke(block('Mert Probe'));
    await klicke(knopf(dialog()!, 'Nicht erschienen'));
    await setze(datumsfeld(), '17.12.2026', 'input');
    await waehle('von', '15:00');
    await absenden();
    expect(termin('Mert Probe').datum).toBe('17.12.2026');
    expect(meldung()!.knopf).toBeUndefined();
  });

  it('setzt den Fokus nach dem Absagen auf das Datum in der Überschrift', async () => {
    await oeffne();
    await klicke(block('Mert Probe'));
    await klicke(feld('.absagen'));
    expect(warnung()!.textContent).toContain('am Do., 10.12. um 10:20');
    await klicke(warnung()!.querySelector('button[type=submit]'));
    expect(document.activeElement).toBe(seite.querySelector('h1 button'));
  });

  it('springt über die Überschrift zu einem Datum und lässt die Ansicht stehen', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await oeffne({ ansicht: 'woche' });
    await klicke(seite.querySelector('h1 button'));
    const tag = await vi.waitFor(() => {
      const gefunden = document.querySelector('[data-tag="17.12.2026"]');
      expect(gefunden).not.toBeNull();
      return gefunden;
    });
    await klicke(tag);
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(navigate.mock.calls[0][1]?.queryParams).toEqual({
      datum: '17.12.2026',
      ansicht: 'woche',
    });
  });

  it('bleibt beim Blättern in der gemerkten Ansicht', async () => {
    await melde();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await oeffne();
    const woche = [...seite.querySelectorAll('.segment label')].find((l) =>
      l.textContent.includes('Woche'),
    )!;
    await klicke(woche.querySelector('input'));
    await oeffne();
    await klicke(seite.querySelector('.blaettern [aria-label="Weiter"]'));
    expect(navigate.mock.lastCall![1]?.queryParams).toEqual({
      datum: '17.12.2026',
      ansicht: 'woche',
    });
  });

  it('findet in der Liste einen Namen, auch ohne Mitgliedschaft und ohne Sperren', async () => {
    const gehe = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await oeffne({ ansicht: 'liste' });
    const suche = seite.querySelector<HTMLInputElement>('input[type=search]')!;
    await setze(suche, 'probe MERT', 'input');
    const namen = [...seite.querySelectorAll('app-termin-liste .name')].map((n) => n.textContent);
    expect(namen).toEqual(['Mert Probe']);
    expect(seite.querySelector('header [role=status]')!.textContent).toBe('1 Termin');

    await setze(suche, 'gibtesnicht', 'input');
    expect(seite.querySelector('app-termin-liste')!.textContent).toContain('Niemanden gefunden');
    expect(gehe).not.toHaveBeenCalled();
  });

  it('merkt sich die gewählte Ansicht bis zum Abmelden, ein Link mit Datum meint den Tag', async () => {
    await melde();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await oeffne();
    const monat = [...seite.querySelectorAll('.segment label')].find((l) =>
      l.textContent.includes('Monat'),
    )!;
    await klicke(monat.querySelector('input'));
    expect(navigate.mock.calls[0][1]?.queryParams).toEqual({ ansicht: 'monat' });

    await oeffne();
    expect(seite.querySelector('app-monat')).not.toBeNull();
    // Nur der Tag aus dem Monat kommt neu in den Verlauf.
    await klicke(seite.querySelector('button.nummer'));
    expect(navigate.mock.lastCall![1]?.replaceUrl).toBe(false);

    await oeffne({ datum: '15.12.2026' });
    expect(seite.querySelector('app-monat')).toBeNull();
    await klicke(knopf(seite, 'Heute'));
    expect(navigate.mock.lastCall![1]?.queryParams).toEqual({ datum: null, ansicht: 'tag' });

    await firstValueFrom(TestBed.inject(AuthService).logout(), { defaultValue: null });
    await fixture.whenStable();
    expect(TestBed.inject(LetzteAnsicht).wert()).toBeNull();
  });

  it('zeigt die Linie für „jetzt“ nur, wenn heute zu sehen ist', async () => {
    await oeffne({ ansicht: 'woche' });
    expect(seite.querySelectorAll('.jetzt')).toHaveLength(1);
    expect(seite.querySelector('.uhr-jetzt')!.textContent).toBe('10:30');
    fixture.componentRef.setInput('datum', '17.12.2026');
    await fixture.whenStable();
    expect(seite.querySelector('.jetzt, .uhr-jetzt')).toBeNull();
  });
});
