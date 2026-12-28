import { Dialog } from '@angular/cdk/dialog';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, firstValueFrom } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { AufgabenService, AuthService } from '../../core/services';
import { AufgabenStand } from '../../shared/aufgaben-stand';
import { Aufgaben } from './aufgaben';

describe('Aufgaben', () => {
  let fixture: ComponentFixture<Aufgaben>;
  let seite: HTMLElement;

  // Der Dialog kommt erst beim Klick. Das erste Laden kann länger dauern, als `waitUntil` wartet.
  beforeAll(() => import('./aufgabe-dialog'));

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideMockServices(), provideRouter([])] });
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    fixture = TestBed.createComponent(Aufgaben);
    seite = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => TestBed.inject(Dialog).closeAll());

  const knopf = (wurzel: ParentNode, text: string) =>
    [...wurzel.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text))!;
  const offene = () => TestBed.inject(AufgabenStand).offene()!;

  it('öffnet mit „Neue Aufgabe“ gleich den Dialog und legt an', async () => {
    expect(seite.querySelector('.karte input[type=text]')).toBeNull();
    knopf(seite, 'Neue Aufgabe').click();
    const dialog = await vi.waitUntil(() => document.querySelector('app-aufgabe-dialog'));
    await fixture.whenStable();
    expect(dialog.querySelector('h2')!.textContent).toBe('Neue Aufgabe');

    const text = dialog.querySelector<HTMLInputElement>('app-textfeld input')!;
    text.value = 'Formulare nachdrucken';
    text.dispatchEvent(new Event('input'));
    knopf(dialog, 'Speichern').click();
    await fixture.whenStable();
    expect(document.querySelector('app-aufgabe-dialog')).toBeNull();
    expect(seite.textContent).toContain('Formulare nachdrucken');
  });

  /** Gelöscht wird im Fenster der Aufgabe, in der Liste gibt es dafür keinen Knopf. */
  async function loescheErste(antwort: string): Promise<void> {
    seite.querySelector<HTMLButtonElement>('app-aufgabe-zeile .text')!.click();
    const dialog = await vi.waitUntil(() => document.querySelector('app-aufgabe-dialog'));
    await fixture.whenStable();
    knopf(dialog, 'Aufgabe löschen').click();
    await fixture.whenStable();
    knopf(document.querySelector('app-rueckfrage-dialog')!, antwort).click();
    await fixture.whenStable();
  }

  it('löscht im Fenster der Aufgabe erst nach der Rückfrage', async () => {
    const remove = vi.spyOn(TestBed.inject(AufgabenService), 'remove');
    const vorher = offene().length;
    await loescheErste('Abbrechen');
    expect(remove).not.toHaveBeenCalled();
    expect(offene()).toHaveLength(vorher);
    TestBed.inject(Dialog).closeAll();
    await fixture.whenStable();

    await loescheErste('Löschen');
    expect(remove).toHaveBeenCalledTimes(1);
    expect(offene()).toHaveLength(vorher - 1);
  });

  it('gibt den Fokus nach dem Abhaken und Löschen der nächsten Aufgabe', async () => {
    document.body.append(seite);
    const [, zweite, dritte] = offene().map((a) => a.text);
    const mitFokus = () => document.activeElement?.textContent;
    const haken = seite.querySelectorAll<HTMLInputElement>('.haken input')[0];
    haken.focus();
    haken.click();
    await fixture.whenStable();
    expect(mitFokus()).toBe(zweite);

    await loescheErste('Löschen');
    await vi.waitUntil(() => mitFokus() === dritte);
    seite.remove();
  });

  it('zeigt bei „Erledigt“ einen Ausfall und später den alten Stand', async () => {
    const dienst = TestBed.inject(AufgabenService);
    const erledigte = vi.spyOn(dienst, 'erledigte').mockReturnValue(EMPTY);
    seite.querySelectorAll<HTMLInputElement>('.segment input')[2].click();
    await fixture.whenStable();
    expect(seite.querySelector('app-ladefehler')).not.toBeNull();
    expect(seite.textContent).not.toContain('Noch nichts erledigt');

    erledigte.mockRestore();
    knopf(seite, 'Noch einmal versuchen').click();
    await fixture.whenStable();
    const zeilen = () => seite.querySelectorAll('app-aufgabe-zeile').length;
    const vorher = zeilen();
    expect(vorher).toBeGreaterThan(0);

    vi.spyOn(dienst, 'erledigte').mockReturnValue(EMPTY);
    TestBed.inject(AufgabenStand).neuLaden();
    await fixture.whenStable();
    expect(zeilen()).toBe(vorher);
    expect(seite.querySelector('app-ladefehler')).toBeNull();
  });

  it('wählt im Dialog ein Mitglied mit der Tastatur und lässt den Fokus dort', async () => {
    knopf(seite, 'Neue Aufgabe').click();
    const dialog = await vi.waitUntil(() => document.querySelector('app-aufgabe-dialog'));
    await fixture.whenStable();
    const feld = dialog.querySelector<HTMLInputElement>('app-mitglied-suche input')!;
    feld.focus();
    feld.value = 'kir';
    feld.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    for (const key of ['ArrowDown', 'Enter']) {
      feld.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      await fixture.whenStable();
    }
    const weg = dialog.querySelector<HTMLButtonElement>('.gewaehlt button')!;
    expect(document.activeElement).toBe(weg);
    weg.click();
    await fixture.whenStable();
    expect(document.activeElement).toBe(dialog.querySelector('app-mitglied-suche input'));
  });
});
