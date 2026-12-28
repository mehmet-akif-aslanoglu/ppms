import { Dialog } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { AuthService, NachrichtenService } from '../../core/services';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { Nachrichten } from './nachrichten';

describe('Nachrichten', () => {
  let chat: NachrichtenService;

  beforeEach(async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      },
    );
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    chat = TestBed.inject(NachrichtenService);
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
    vi.unstubAllGlobals();
  });

  async function zeige(id: string) {
    const fixture = TestBed.createComponent(Nachrichten);
    fixture.componentRef.setInput('chat', id);
    await fixture.whenStable();
    return { fixture, seite: fixture.nativeElement as HTMLElement };
  }

  const knopf = (wurzel: ParentNode, text: string) =>
    [...wurzel.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text))!;

  it('lädt je 100 Nachrichten, und neue verdrängen oben keine', async () => {
    const store = TestBed.inject(MockStore);
    const viele = Array.from({ length: 250 }, (_, i) => ({
      id: `n${i}`,
      vonId: 'p2',
      datum: '09.12.2026',
      zeit: '10:00',
      text: `Nachricht ${i}`,
      verweise: [],
    }));
    store.unterhaltungen.update((alle) =>
      alle.map((u) => (u.id === 'u3' ? { ...u, nachrichten: viele, gelesenBis: 'n249' } : u)),
    );
    const { fixture, seite } = await zeige('u3');
    const da = () => seite.querySelectorAll('li.nachricht').length;
    expect(da()).toBe(100);

    knopf(seite, 'Ältere anzeigen').click();
    await fixture.whenStable();
    expect(da()).toBe(200);

    await firstValueFrom(chat.senden('u3', { text: 'neu', verweise: [] }));
    fixture.debugElement.injector.get(NachrichtenStand).neuLaden();
    await fixture.whenStable();
    expect(da()).toBe(201);
    expect(seite.querySelector('li.nachricht')!.textContent).toContain('Nachricht 50');
  });

  it('ändert eine Gruppe und schickt mit, was vorher zu sehen war', async () => {
    const aendern = vi.spyOn(chat, 'aendern');
    const { fixture, seite } = await zeige('u4');
    knopf(seite, 'Gruppe ändern').click();
    await fixture.whenStable();

    const dialog = document.querySelector('app-neue-unterhaltung-dialog')!;
    expect(dialog.querySelector('legend')!.textContent).toBe('Personen');
    const haken = [...dialog.querySelectorAll('label')];
    const selin = haken.find((l) => l.textContent.includes('Selin'))!.querySelector('input')!;
    expect(selin.checked).toBe(true);
    selin.click();
    const name = dialog.querySelector<HTMLInputElement>('app-textfeld input')!;
    name.value = 'Renten';
    name.dispatchEvent(new Event('input'));
    knopf(dialog, 'Speichern').click();
    await fixture.whenStable();

    expect(aendern).toHaveBeenCalledWith(
      'u4',
      { name: 'Pension', personen: ['p1', 'p5', 'p2'] },
      { name: 'Renten', personen: ['p1', 'p2'] },
    );
    expect(seite.querySelector('.chat h2')!.textContent).toBe('Renten');
  });

  it('lässt „Alle“ nicht ändern', async () => {
    const { seite } = await zeige('u2');
    expect(seite.querySelector('.personen')).toBeNull();
  });

  /** Die Gruppe „Pension“ mit p1, p2 und p5 hat hier jemand anderer angelegt. */
  const fremdeGruppe = (personen = ['p1', 'p2', 'p5']) =>
    TestBed.inject(MockStore).unterhaltungen.update((alle) =>
      alle.map((u) => (u.id === 'u4' ? { ...u, angelegtVonId: 'p2', personen } : u)),
    );

  it('lässt in einer fremden Gruppe nur Personen hinzufügen', async () => {
    fremdeGruppe();
    const aendern = vi.spyOn(chat, 'aendern');
    const { fixture, seite } = await zeige('u4');
    knopf(seite, 'Person hinzufügen').click();
    await fixture.whenStable();

    const dialog = document.querySelector('app-neue-unterhaltung-dialog')!;
    expect(dialog.querySelector('h2')!.textContent).toBe('Personen hinzufügen');
    expect(dialog.querySelector('app-textfeld')).toBeNull();
    const haken = [...dialog.querySelectorAll<HTMLInputElement>('.personen input')];
    // Wer schon dabei ist, lässt sich nicht abwählen.
    expect(haken.filter((h) => h.checked)).toHaveLength(2);
    expect(haken.every((h) => h.checked === h.disabled)).toBe(true);

    knopf(dialog, 'Speichern').click();
    await fixture.whenStable();
    expect(aendern).not.toHaveBeenCalled();
    expect(dialog.textContent).toContain('Bitte mindestens eine Person auswählen');

    [...dialog.querySelectorAll('label')]
      .find((l) => l.textContent.includes('Nazlı'))!
      .querySelector('input')!
      .click();
    knopf(dialog, 'Speichern').click();
    await fixture.whenStable();
    expect(aendern).toHaveBeenCalledWith(
      'u4',
      { name: 'Pension', personen: ['p1', 'p5', 'p2'] },
      { name: 'Pension', personen: ['p1', 'p5', 'p2', 'p3'] },
    );
    expect(document.querySelector('app-neue-unterhaltung-dialog')).toBeNull();
    expect(seite.querySelector('.chat header .klein')!.textContent).toContain('Nazlı');
  });

  it('sagt, wenn schon alle in der Gruppe sind', async () => {
    fremdeGruppe(
      TestBed.inject(MockStore)
        .personen()
        .map((p) => p.id),
    );
    const { fixture, seite } = await zeige('u4');
    knopf(seite, 'Person hinzufügen').click();
    await fixture.whenStable();
    const dialog = document.querySelector('app-neue-unterhaltung-dialog')!;
    expect(dialog.textContent).toContain('Es sind schon alle dabei.');
    expect(knopf(dialog, 'Speichern')).toBeUndefined();
  });

  it('zeigt einen Entwurf in der Liste, aber nicht bei der offenen Unterhaltung', async () => {
    const { fixture, seite } = await zeige('u3');
    const stand = TestBed.inject(NachrichtenStand);
    const auszug = (id: string) => seite.querySelector(`#chat-${id} .auszug`)!.textContent;
    stand.merkeEntwurf('u3', { text: 'offen', verweise: [] });
    stand.merkeEntwurf('u4', { text: 'Ich schaue\nnach', verweise: [] });
    await fixture.whenStable();
    expect(auszug('u4')).toBe('Entwurf: Ich schaue nach');
    expect(auszug('u3')).not.toContain('Entwurf');
  });

  it('zeigt „Nach unten“ nur, wenn man weiter oben liest', async () => {
    const { fixture, seite } = await zeige('u3');
    expect(seite.querySelector('.nach-unten')).toBeNull();
    const verlauf = seite.querySelector('app-verlauf')!;
    // jsdom misst nichts, deshalb sind die Maße hier erfunden.
    Object.defineProperty(verlauf, 'scrollHeight', { value: 1000 });
    Object.defineProperty(verlauf, 'clientHeight', { value: 300 });
    verlauf.dispatchEvent(new Event('scroll')); // Nur die Größe hat sich geändert.
    verlauf.scrollTop = 100;
    verlauf.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
    const runter = () => seite.querySelector<HTMLButtonElement>('.nach-unten button');
    expect(runter()!.getAttribute('aria-label')).toBe('Nach unten');

    TestBed.inject(MockStore).unterhaltungen.update((alle) =>
      alle.map((u) =>
        u.id === 'u3'
          ? {
              ...u,
              nachrichten: [
                ...u.nachrichten,
                { ...u.nachrichten[0], id: 'neu', vonId: 'p2', text: 'Neu', verweise: [] },
              ],
            }
          : u,
      ),
    );
    TestBed.inject(NachrichtenStand).neuLaden();
    await fixture.whenStable();
    expect(runter()!.textContent).toContain('Neue Nachricht');

    runter()!.click();
    await fixture.whenStable();
    expect(runter()).toBeNull();
    expect(verlauf.scrollTop).toBe(1000);
  });

  it('macht am Handy mit Enter eine neue Zeile, am Computer sendet Enter', async () => {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    const senden = vi.spyOn(chat, 'senden');
    let handy = true;
    vi.stubGlobal('matchMedia', (frage: string) =>
      Object.assign(new EventTarget(), { matches: frage === '(pointer: coarse)' && handy }),
    );
    const { fixture, seite } = await zeige('u3');
    document.body.append(seite);
    const feld = seite.querySelector<HTMLElement>('app-schreibfeld .eingabe')!;
    feld.textContent = 'Hallo';
    getSelection()!.collapse(feld.firstChild, 5);
    feld.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    const enter = async (ctrlKey = false) => {
      feld.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', ctrlKey, bubbles: true, cancelable: true }),
      );
      await fixture.whenStable();
    };
    await enter();
    expect(senden).not.toHaveBeenCalled();
    await enter(true); // Tablet mit Tastatur
    expect(senden).toHaveBeenCalledTimes(1);

    handy = false;
    feld.textContent = 'Zweite';
    getSelection()!.collapse(feld.firstChild, 6);
    feld.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    await enter();
    expect(senden).toHaveBeenCalledTimes(2);
    seite.remove();
  });

  it('schickt das „/“ vom Knopf nicht mit', async () => {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    const senden = vi.spyOn(chat, 'senden');
    const { fixture, seite } = await zeige('u3');
    document.body.append(seite);
    const feld = seite.querySelector<HTMLElement>('app-schreibfeld .eingabe')!;
    const abschicken = seite.querySelector<HTMLButtonElement>('.senden')!;
    const kalender = seite.querySelector<HTMLButtonElement>('.knoepfe button')!;

    kalender.click();
    await fixture.whenStable();
    expect(feld.textContent).toBe('/');
    expect(abschicken.disabled).toBe(true);
    abschicken.click();
    expect(senden).not.toHaveBeenCalled();
    kalender.click(); // Noch einmal schließt die Auswahl, das Zeichen ist weg.
    await fixture.whenStable();
    expect(feld.textContent).toBe('');

    feld.textContent = 'Hallo';
    getSelection()!.collapse(feld.firstChild, 5);
    feld.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    kalender.click();
    await fixture.whenStable();
    expect(feld.textContent).toBe('Hallo /');
    abschicken.click();
    expect(senden).toHaveBeenCalledTimes(1);
    expect(senden).toHaveBeenCalledWith('u3', { text: 'Hallo', verweise: [] });

    // Selbst getippt bleibt es stehen.
    feld.textContent = 'ja /';
    getSelection()!.collapse(feld.firstChild, 4);
    feld.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    await fixture.whenStable();
    abschicken.click();
    expect(senden).toHaveBeenLastCalledWith('u3', { text: 'ja /', verweise: [] });
    seite.remove();
  });
});
