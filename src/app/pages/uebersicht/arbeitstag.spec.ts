import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { EMPTY, firstValueFrom } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { AuthService, TerminService } from '../../core/services';
import { MeldungService } from '../../shared/meldung';
import { TerminOeffner } from '../kalender/termin-oeffner';
import { Arbeitstag } from './arbeitstag';
import { AufgabenHeute } from './aufgaben-heute';

describe('Arbeitstag', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
  });

  it('erkennt eigene Termine an der id, auch wenn zwei gleich heißen', async () => {
    const store = TestBed.inject(MockStore);
    // Taner (p2) heißt wie die angemeldete Person (p1).
    store.personen.update((alle) =>
      alle.map((p) => (p.id === 'p2' ? { ...p, name: 'Defne Duru' } : p)),
    );
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    const fixture = TestBed.createComponent(Arbeitstag);
    await fixture.whenStable();

    const eigene = store.termine().filter((t) => t.datum === '10.12.2026' && t.beraterId === 'p1');
    const seite: HTMLElement = fixture.nativeElement;
    const markiert = [...seite.querySelectorAll('.eigener')];
    expect(markiert.length).toBeGreaterThan(0);
    expect(markiert.length).toBeLessThanOrEqual(eigene.length);
    for (const zeile of markiert) {
      expect(eigene.some((t) => zeile.textContent.includes(t.name))).toBe(true);
    }
  });

  it('trägt mit einem Klick ein, ob jemand gekommen ist, und nimmt es wieder zurück', async () => {
    const store = TestBed.inject(MockStore);
    const fixture = TestBed.createComponent(Arbeitstag);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const heutige = store
      .termine()
      .filter((t) => t.datum === '10.12.2026' && t.status === 'Geplant' && t.von <= '10:30');
    // Auch die schon beendeten stehen da, kommende haben keine Knöpfe.
    const gruppen = [...seite.querySelectorAll('app-anwesenheit')];
    expect(gruppen.map((g) => g.getAttribute('aria-label')).sort()).toEqual(
      heutige.map((t) => t.name).sort(),
    );

    const { id, name } = heutige[0];
    const knopf = (nr: number) =>
      seite.querySelectorAll<HTMLButtonElement>(`app-anwesenheit[aria-label="${name}"] button`)[nr];
    const stand = () => store.termine().find((t) => t.id === id)!.anwesenheit;
    for (const [nr, erwartet] of [
      [1, 'Nicht erschienen'],
      [0, 'Erschienen'],
      [0, ''],
    ] as const) {
      knopf(nr).click();
      await fixture.whenStable();
      expect(stand()).toBe(erwartet);
      expect(knopf(nr).getAttribute('aria-pressed')).toBe(String(!!erwartet));
    }
  });

  it('führt über den Namen in die Akte und über die übrige Zeile zum Termin', async () => {
    const bearbeiten = vi.spyOn(TestBed.inject(TerminOeffner), 'oeffne').mockReturnValue(EMPTY);
    const router = TestBed.inject(Router);
    const gehe = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Arbeitstag);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const link = seite.querySelector<HTMLAnchorElement>('.termin a.name')!;
    expect(link.closest('button')).toBeNull();
    link.click();
    expect(gehe).toHaveBeenCalledOnce();
    expect(router.serializeUrl(gehe.mock.calls[0][0] as UrlTree)).toMatch(/^\/mitglieder\/\d{4}-/);
    expect(bearbeiten).not.toHaveBeenCalled();

    const zeit = link.closest('.termin')!.querySelector<HTMLButtonElement>('.zeit')!;
    expect(zeit.getAttribute('aria-label')).toContain(link.textContent);
    zeit.click();
    expect(bearbeiten).toHaveBeenCalledOnce();
    expect(gehe).toHaveBeenCalledOnce();
  });

  it('sammelt vergangene Termine mit Eintrag und holt sie nach „Rückgängig“ zurück', async () => {
    const fixture = TestBed.createComponent(Arbeitstag);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const namen = (wo: string) =>
      [...seite.querySelectorAll(`${wo} app-anwesenheit`)].map((a) => a.getAttribute('aria-label'));
    const offen = namen('h3 + ul');
    expect(offen.length).toBeGreaterThan(0);
    const vorher = namen('details').length;

    seite.querySelector<HTMLButtonElement>('h3 + ul app-anwesenheit button')!.click();
    await fixture.whenStable();
    expect(namen('h3 + ul')).toEqual(offen.slice(1));
    expect(namen('details')).toContain(offen[0]);
    expect(seite.querySelector('summary')!.textContent).toBe(`${vorher + 1} schon eingetragen`);

    // Offen bleibt offen, auch wenn neu geladen wird.
    const details = seite.querySelector('details')!;
    details.open = true;
    fixture.componentInstance.neuLaden();
    await fixture.whenStable();
    expect(seite.querySelector('details')).toBe(details);
    expect(details.open).toBe(true);

    TestBed.inject(MeldungService).drueckeKnopf();
    await fixture.whenStable();
    expect(namen('h3 + ul')).toEqual(offen);
  });

  it('zeigt freie Zeiten für drei Tage und legt mit einem Klick dort an', async () => {
    const oeffne = vi.spyOn(TestBed.inject(TerminOeffner), 'oeffne').mockReturnValue(EMPTY);
    const fixture = TestBed.createComponent(Arbeitstag);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const tage = [...seite.querySelectorAll('.frei')];
    expect(tage).toHaveLength(3);
    expect(tage[0].querySelector('span')!.textContent).toBe('Heute');
    for (const tag of tage) {
      expect(tag.querySelectorAll('button').length).toBeGreaterThan(0);
      expect(tag.querySelectorAll('button').length).toBeLessThanOrEqual(3);
    }
    const zeit = tage[1].querySelector('button')!;
    zeit.click();
    const anlegen = vi.fn(() => EMPTY);
    oeffne.mock.calls[0][0]({ anlegen } as never);
    expect(anlegen).toHaveBeenCalledWith({
      datum: expect.not.stringContaining('10.12.2026'),
      von: zeit.textContent.trim(),
    });
  });

  it('verrät eine Notiz nur mit einem Zeichen', async () => {
    const fixture = TestBed.createComponent(Arbeitstag);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const mitNotiz = [...seite.querySelectorAll('.termin')].filter((z) =>
      z.querySelector('svg[aria-label=Notiz]'),
    );
    expect(mitNotiz.length).toBeGreaterThan(0);
    expect(seite.textContent).not.toContain('Kann erst am Nachmittag');
  });

  it('zeigt bei einem Ausfall einen Fehler mit Knopf, die Aufgaben trotzdem', async () => {
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    const liste = vi.spyOn(TestBed.inject(TerminService), 'list').mockReturnValue(EMPTY);
    const fixture = TestBed.createComponent(Arbeitstag);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const fehler = () => seite.querySelector('app-ladefehler');
    expect(fehler()).not.toBeNull();
    expect(seite.querySelector('app-aufgabe-zeile')).not.toBeNull();

    liste.mockRestore();
    fehler()!.querySelector('button')!.click();
    await fixture.whenStable();
    expect(fehler()).toBeNull();
    const anzahl = seite.querySelectorAll('.termin').length;
    expect(anzahl).toBeGreaterThan(0);

    // Später bleibt bei einem Ausfall der alte Stand stehen.
    vi.spyOn(TestBed.inject(TerminService), 'list').mockReturnValue(EMPTY);
    fixture.componentInstance.neuLaden();
    await fixture.whenStable();
    expect(fehler()).toBeNull();
    expect(seite.querySelectorAll('.termin').length).toBe(anzahl);
  });

  it('gibt den Fokus nach dem Abhaken weiter, zuletzt an die Überschrift', async () => {
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    const fixture = TestBed.createComponent(AufgabenHeute);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const haken = () => [...seite.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
    expect(haken().length).toBeGreaterThan(1);
    const zweite = haken()[1];
    haken()[0].focus();
    haken()[0].click();
    await fixture.whenStable();
    expect(document.activeElement).toBe(zweite);
    while (haken().length) {
      haken()[0].focus();
      haken()[0].click();
      await fixture.whenStable();
    }
    expect(document.activeElement).toBe(seite.querySelector('h2'));
  });
});
