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

    seite.querySelector<HTMLButtonElement>('.loeschen')!.click();
    await fixture.whenStable();
    expect(loeschen).not.toHaveBeenCalled();
    knopf(document.querySelector('app-rueckfrage-dialog')!, 'Löschen').click();
    await fixture.whenStable();
    expect(loeschen).toHaveBeenCalledWith('u3-2');
  });

  it('nennt mehrere Nachrichten hintereinander nur einmal, bis eine Pause dazwischen liegt', async () => {
    const { fixture, seite } = await zeige('u3');
    const [vorlage] = (await firstValueFrom(chat.nachrichten('u3', 100))).nachrichten;
    const n = (id: string, zeit: string, vonId = 'p2', datum = '09.12.2026') => ({
      ...vorlage,
      id,
      zeit,
      vonId,
      datum,
    });
    fixture.componentRef.setInput('nachrichten', [
      n('a', '09:00'),
      n('b', '09:05'),
      n('c', '09:11'),
      n('d', '09:12', 'p3'),
      n('e', '09:12', 'p3', '10.12.2026'),
    ]);
    await fixture.whenStable();
    const zeilen = [...seite.querySelectorAll('.nachricht')];
    expect(zeilen.map((z) => z.classList.contains('folge'))).toEqual([
      false,
      true,
      false,
      false,
      false,
    ]);
    expect(zeilen.map((z) => !!z.querySelector('app-avatar'))).toEqual([
      true,
      false,
      true,
      true,
      true,
    ]);
  });

  it('zeigt „Löschen“ nach dem Antippen der eigenen Nachricht, bei fremden nicht', async () => {
    const { fixture, seite } = await zeige('u3');
    const tippeAn = async (wahl: string) => {
      seite.querySelector<HTMLElement>(`${wahl} .blase`)!.click();
      await fixture.whenStable();
    };
    await tippeAn('.nachricht:not(.eigene)');
    expect(seite.querySelector('.gewaehlt')).toBeNull();
    await tippeAn('.eigene');
    expect(seite.querySelectorAll('.eigene.gewaehlt')).toHaveLength(1);
    await tippeAn('.eigene');
    expect(seite.querySelector('.gewaehlt')).toBeNull();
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
