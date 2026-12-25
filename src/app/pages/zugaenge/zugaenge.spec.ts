import { provideHttpClient } from '@angular/common/http';
import { Provider } from '@angular/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { provideRouter } from '@angular/router';
import { HttpZugangService } from '../../core/http/http-services';
import { provideMockServices } from '../../core/mock/mock-services';
import { Zugang } from '../../core/models';
import { ZugangService } from '../../core/services';
import { PasswortDialog } from './passwort-dialog';
import { Zugaenge } from './zugaenge';

const ZUGANG: Zugang = {
  id: '4',
  vorname: 'Test',
  nachname: 'Muster',
  benutzername: 'test.muster',
  rolle: 'Mitarbeiter:in',
  aktiv: true,
  email: '',
  telefon: '',
};

function starte(...weitere: Provider[]): HttpTestingController {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideMockServices(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: ZugangService, useClass: HttpZugangService },
      ...weitere,
    ],
  });
  return TestBed.inject(HttpTestingController);
}

const tippe = (dialog: Element, werte: string[]) =>
  dialog.querySelectorAll('input').forEach((feld, i) => {
    feld.value = werte[i];
    feld.dispatchEvent(new Event('input'));
  });
const absenden = (dialog: Element) =>
  dialog.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));

describe('Zugänge', () => {
  let server: HttpTestingController;
  let fixture: ComponentFixture<Zugaenge>;
  let seite: HTMLElement;

  const dialog = () => document.querySelector('app-zugang-dialog, app-neues-passwort-dialog')!;

  async function lade(zugaenge: Zugang[]): Promise<void> {
    server.expectOne({ method: 'GET', url: '/api/zugaenge' }).flush(zugaenge);
    await fixture.whenStable();
  }

  /** Öffnet das Menü der ersten Zeile und wählt den Eintrag. */
  async function waehle(eintrag: string): Promise<void> {
    seite.querySelector<HTMLButtonElement>('tbody button')!.click();
    await fixture.whenStable();
    [...document.querySelectorAll<HTMLButtonElement>('.menue-liste button')]
      .find((b) => b.textContent.trim() === eintrag)!
      .click();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    server = starte();
    fixture = TestBed.createComponent(Zugaenge);
    seite = fixture.nativeElement;
    await fixture.whenStable();
    await lade([ZUGANG]);
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
    server.verify();
  });

  it('zeigt Name, Benutzername, Rolle und Status', () => {
    const zeile = seite.querySelector('tbody tr')!.textContent;
    for (const wert of ['Test Muster', 'test.muster', 'Mitarbeiter:in', 'Aktiv']) {
      expect(zeile).toContain(wert);
    }
  });

  it('legt einen Zugang an, erst mit einem Passwort ab 8 Zeichen', async () => {
    seite.querySelector<HTMLButtonElement>('.neu')!.click();
    await fixture.whenStable();
    tippe(dialog(), ['Neu', 'Muster', 'neu.muster', '', '', 'kurz']);
    absenden(dialog());
    server.expectNone('/api/zugaenge');

    // Nur ein Wert, auch wenn jeder Teil für sich passen würde.
    tippe(dialog(), [
      'Neu',
      'Muster',
      'neu.muster',
      'a@example.com, b@example.com',
      '',
      'erfunden-123',
    ]);
    absenden(dialog());
    server.expectNone('/api/zugaenge');

    tippe(dialog(), ['Neu', 'Muster', 'neu.muster', ' neu@example.com ', '', 'erfunden-123']);
    absenden(dialog());
    const anfrage = server.expectOne({ method: 'POST', url: '/api/zugaenge' });
    expect(anfrage.request.body).toEqual({
      vorname: 'Neu',
      nachname: 'Muster',
      benutzername: 'neu.muster',
      rolle: 'Mitarbeiter:in',
      passwort: 'erfunden-123',
      email: 'neu@example.com',
      telefon: '',
    });
    anfrage.flush(ZUGANG);
    await lade([ZUGANG]);
  });

  it('schickt beim Bearbeiten nur, was geändert wurde', async () => {
    await waehle('Bearbeiten');
    tippe(dialog(), ['Anders', 'Muster', '', '+43 660 000 00 00']);
    absenden(dialog());
    const anfrage = server.expectOne({ method: 'PATCH', url: '/api/zugaenge/4' });
    expect(anfrage.request.body).toEqual({
      vorname: 'Anders',
      telefon: '+43 660 000 00 00',
    });
    anfrage.flush(ZUGANG);
    await lade([ZUGANG]);
  });

  it('setzt ein neues Passwort', async () => {
    await waehle('Neues Passwort setzen');
    tippe(dialog(), ['erfunden-456']);
    absenden(dialog());
    const anfrage = server.expectOne({ method: 'PATCH', url: '/api/zugaenge/4' });
    expect(anfrage.request.body).toEqual({ passwort: 'erfunden-456' });
    anfrage.flush(ZUGANG);
    await lade([ZUGANG]);
  });

  it('sperrt erst nach der Rückfrage und entsperrt wieder', async () => {
    await waehle('Sperren');
    server.expectNone('/api/zugaenge/4');
    const frage = document.querySelector('app-rueckfrage-dialog')!;
    expect(frage.textContent).toContain('Test Muster');
    absenden(frage);
    const sperre = server.expectOne('/api/zugaenge/4');
    expect(sperre.request.body).toEqual({ aktiv: false });
    sperre.flush({ ...ZUGANG, aktiv: false });
    await fixture.whenStable();
    await lade([{ ...ZUGANG, aktiv: false }]);
    expect(seite.querySelector('tbody tr')!.textContent).toContain('Gesperrt');

    await waehle('Entsperren');
    const frei = server.expectOne('/api/zugaenge/4');
    expect(frei.request.body).toEqual({ aktiv: true });
    frei.flush(ZUGANG);
    await lade([ZUGANG]);
  });
});

describe('Eigenes Passwort ändern', () => {
  it('verlangt die Wiederholung und schickt bisheriges und neues', async () => {
    const close = vi.fn();
    const server = starte({ provide: DialogRef, useValue: { close } });
    const fixture = TestBed.createComponent(PasswortDialog);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    expect([...seite.querySelectorAll('input')].map((i) => i.autocomplete)).toEqual([
      'current-password',
      'new-password',
      'new-password',
    ]);

    tippe(seite, ['erfunden-alt', 'erfunden-neu', 'vertippt']);
    absenden(seite);
    server.expectNone('/api/sitzung/passwort');

    tippe(seite, ['erfunden-alt', 'erfunden-neu', 'erfunden-neu']);
    absenden(seite);
    const anfrage = server.expectOne('/api/sitzung/passwort');
    expect(anfrage.request.method).toBe('PUT');
    expect(anfrage.request.body).toEqual({ bisher: 'erfunden-alt', neu: 'erfunden-neu' });
    expect(close).not.toHaveBeenCalled();
    anfrage.flush(null, { status: 204, statusText: '' });
    expect(close).toHaveBeenCalled();
    server.verify();
  });
});
