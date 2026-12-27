import { Dialog } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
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
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    chat = TestBed.inject(NachrichtenService);
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
    vi.unstubAllGlobals();
  });

  async function zeige(id: string, weitere = false) {
    const fixture = TestBed.createComponent(Verlauf);
    const liste = await firstValueFrom(chat.nachrichten(id, 100));
    fixture.componentRef.setInput('nachrichten', liste.nachrichten);
    fixture.componentRef.setInput('weitere', weitere);
    await fixture.whenStable();
    return { fixture, seite: fixture.nativeElement as HTMLElement };
  }

  const knopf = (wurzel: ParentNode, text: string) =>
    [...wurzel.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text))!;

  it('öffnet Termine, gelöschte nicht', async () => {
    const { seite } = await zeige('u3');
    expect(seite.querySelectorAll('button.verweis').length).toBeGreaterThan(0);
    const { seite: andere } = await zeige('u5');
    expect(andere.querySelectorAll('button.verweis')).toHaveLength(0);
    expect(andere.textContent).toContain('Gelöschter Termin');
  });

  it('löscht eine eigene Nachricht erst nach der Rückfrage', async () => {
    const loeschen = vi.spyOn(chat, 'loeschen');
    const { fixture, seite } = await zeige('u3');
    // Nur die zwei eigenen haben einen Knopf.
    expect(seite.querySelectorAll('.loeschen')).toHaveLength(2);

    knopf(seite, 'Nachricht löschen').click();
    await fixture.whenStable();
    expect(loeschen).not.toHaveBeenCalled();
    knopf(document.querySelector('app-rueckfrage-dialog')!, 'Löschen').click();
    await fixture.whenStable();
    expect(loeschen).toHaveBeenCalledWith('u3-2');
  });

  it('bietet Ältere nur an, wenn es welche gibt', async () => {
    const { seite } = await zeige('u3');
    expect(knopf(seite, 'Ältere anzeigen')).toBeUndefined();
    const { fixture, seite: lang } = await zeige('u3', true);
    const gewollt = vi.fn();
    fixture.componentInstance.aeltere.subscribe(gewollt);
    knopf(lang, 'Ältere anzeigen').click();
    expect(gewollt).toHaveBeenCalledTimes(1);
  });
});
