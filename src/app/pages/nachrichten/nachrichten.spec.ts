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
    expect(knopf(seite, 'Gruppe ändern')).toBeUndefined();
  });
});
