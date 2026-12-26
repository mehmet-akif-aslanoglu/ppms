import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { AuthService, NachrichtenService } from '../../core/services';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { Nachrichten } from './nachrichten';

describe('Gruppen auf der Seite „Nachrichten“', () => {
  let fixture: ComponentFixture<Nachrichten>;
  let seite: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      },
    );
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    localStorage.clear();
    const router = provideRouter([{ path: 'nachrichten', children: [] }]);
    TestBed.configureTestingModule({ providers: [router, provideMockServices()] });
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
  });

  afterEach(() => vi.unstubAllGlobals());

  const klicke = async (auswahl: string, text = '') => {
    const ziel = [...document.querySelectorAll<HTMLElement>(auswahl)].find((e) =>
      e.textContent!.includes(text),
    )!;
    ziel.click();
    await fixture.whenStable();
  };

  async function oeffne(): Promise<void> {
    fixture = TestBed.createComponent(Nachrichten);
    fixture.componentRef.setInput('chat', 'u4');
    seite = fixture.nativeElement;
    await fixture.whenStable();
  }

  const haekchen = () => document.querySelector<HTMLInputElement>('.freigeben input');

  it('bietet das Freigeben nur an, solange jemand dazukommt, und vergisst es sonst', async () => {
    await oeffne();
    await klicke('button.mehr');
    await klicke('.menue-liste button', 'Gruppe bearbeiten');
    expect(haekchen()).toBeNull();
    await klicke('app-unterhaltung-dialog label', 'Kerem');
    expect(haekchen()!.checked).toBe(false);
    haekchen()!.click();
    await fixture.whenStable();
    await klicke('app-unterhaltung-dialog label', 'Kerem');
    expect(haekchen()).toBeNull();
    await klicke('app-unterhaltung-dialog label', 'Kerem');
    expect(haekchen()!.checked).toBe(false);

    const speichern = vi.spyOn(TestBed.inject(NachrichtenService), 'gruppeAendern');
    haekchen()!.click();
    await fixture.whenStable();
    await klicke('app-unterhaltung-dialog button[type=submit]');
    expect(speichern.mock.calls[0][3]).toBe(true);
  });

  it('fragt vor dem Verlassen, der letzten Person sagt sie, dass alles gelöscht wird', async () => {
    const frage = async () => {
      await klicke('button.mehr');
      await klicke('.menue-liste button', 'Gruppe verlassen');
      return document.querySelector('app-rueckfrage-dialog')!.textContent!;
    };
    await oeffne();
    expect(await frage()).toContain('wenn dich jemand wieder hinzufügt');
    await klicke('app-rueckfrage-dialog footer button');

    const store = TestBed.inject(MockStore);
    store.unterhaltungen.update((alle) =>
      alle.map((u) => (u.id === 'u4' ? { ...u, personenIds: ['p1'] } : u)),
    );
    TestBed.inject(NachrichtenStand).neuLaden();
    await oeffne();
    expect(await frage()).toContain('Du bist die letzte Person');
    await klicke('app-rueckfrage-dialog button[type=submit]');
    expect(store.unterhaltungen().some((u) => u.id === 'u4')).toBe(false);
    expect(seite.querySelector('#chat-u4')).toBeNull();
  });
});
