import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { VERWEIS } from '../../core/nachrichten';
import { AuthService, NachrichtenService } from '../../core/services';
import { Verlauf } from './verlauf';

describe('Verlauf', () => {
  let chat: NachrichtenService;

  beforeEach(async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      },
    );
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    chat = TestBed.inject(NachrichtenService);
  });

  afterEach(() => vi.unstubAllGlobals());

  async function zeige(id: string, anzahl = 100) {
    const teil = await firstValueFrom(chat.nachrichten(id, anzahl));
    const fixture = TestBed.createComponent(Verlauf);
    fixture.componentRef.setInput('nachrichten', teil.nachrichten);
    fixture.componentRef.setInput('mehr', teil.mehr);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    return {
      fixture,
      seite,
      knoepfe: [...seite.querySelectorAll('button.verweis')].map((b) => b.textContent),
      text: seite.textContent,
    };
  }

  it('lässt Termine öffnen', async () => {
    const { knoepfe } = await zeige('u3');
    expect(knoepfe.length).toBeGreaterThan(0);
  });

  it('zeigt Gelöschtes nur als Hinweis', async () => {
    const { knoepfe, text } = await zeige('u5');
    expect(knoepfe).toEqual([]);
    expect(text).toContain('Gelöschtes Mitglied');
    expect(text).toContain('Gelöschter Termin');
  });

  it('zeigt Name und Termin eines selbst eingefügten Verweises', async () => {
    const verweise = [{ art: 'mitglied' as const, id: '2019-200716' }];
    await firstValueFrom(chat.senden('u5', { text: VERWEIS, verweise }));
    const { text } = await zeige('u5');
    expect(text).toContain('Erdal Kırsoy · 2019 200716');
  });

  it('erkennt eigene Nachrichten an der id, auch bei gleichem Namen', async () => {
    const { nachrichten } = await firstValueFrom(chat.nachrichten('u3', 100));
    const fixture = TestBed.createComponent(Verlauf);
    fixture.componentRef.setInput(
      'nachrichten',
      nachrichten.map((n) => ({ ...n, von: 'Defne Duru' })),
    );
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    expect(seite.querySelectorAll('li.nachricht')).toHaveLength(4);
    expect(seite.querySelectorAll('li.eigene')).toHaveLength(2);
    expect(seite.querySelectorAll('button.loeschen')).toHaveLength(2);
  });

  it('zeigt den Papierkorb bei fremden Nachrichten nur, wenn man sie löschen darf', async () => {
    const { fixture, seite } = await zeige('u3');
    expect(seite.querySelectorAll('button.loeschen')).toHaveLength(2);
    fixture.componentRef.setInput('fremdeLoeschbar', true);
    await fixture.whenStable();
    expect(seite.querySelectorAll('button.loeschen')).toHaveLength(4);
  });

  it('bietet ältere Nachrichten an und nennt die Frist erst, wenn alle da sind', async () => {
    const { fixture, seite, text } = await zeige('u3', 2);
    expect(text).not.toContain('1 Jahr');
    let verlangt = false;
    fixture.componentInstance.aeltere.subscribe(() => (verlangt = true));
    seite.querySelector<HTMLButtonElement>('button.aeltere')!.click();
    expect(verlangt).toBe(true);
    expect((await zeige('u3')).text).toContain('1 Jahr');
  });

  it('zeigt bei einem Ausfall den Ladefehler statt einer leeren Unterhaltung', async () => {
    const fixture = TestBed.createComponent(Verlauf);
    fixture.componentRef.setInput('nachrichten', null);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    expect(seite.querySelector('app-ladefehler')).not.toBeNull();
    expect(seite.textContent).not.toContain('Hier steht noch nichts');
  });
});
