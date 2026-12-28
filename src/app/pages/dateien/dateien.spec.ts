import { Dialog } from '@angular/cdk/dialog';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { EMPTY, firstValueFrom } from 'rxjs';
import { DateienDemo } from '../../core/mock/mock-dateien';
import { provideMockServices } from '../../core/mock/mock-services';
import { AuthService, DateienService } from '../../core/services';
import { MeldungService } from '../../shared/meldung';
import { Dateien } from './dateien';

describe('Seite „Dateien“', () => {
  let fixture: ComponentFixture<Dateien>;
  let seite: HTMLElement;

  async function oeffne(ordnerId?: string): Promise<void> {
    fixture = TestBed.createComponent(Dateien);
    fixture.componentRef.setInput('ordnerId', ordnerId);
    seite = fixture.nativeElement;
    await fixture.whenStable();
  }

  const zeilen = () =>
    Array.from(seite.querySelectorAll('.liste .name'), (e) => e.textContent!.trim());

  const knopf = (wurzel: ParentNode, text: string) =>
    [...wurzel.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text))!;

  async function suche(text: string): Promise<void> {
    const feld = seite.querySelector<HTMLInputElement>('#datei-suche')!;
    feld.value = text;
    feld.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  /** Öffnet „…“ in der Zeile und wählt darin einen Eintrag. */
  async function waehle(name: string, aktion: string): Promise<void> {
    const zeile = [...seite.querySelectorAll('.zeile')].find((z) => z.textContent.includes(name))!;
    zeile.querySelector('button')!.click();
    await fixture.whenStable();
    knopf(document.querySelector('.menue-liste')!, aktion).click();
    await fixture.whenStable();
  }

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
    seite.remove();
  });

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'dateien/:ordnerId', children: [] }]),
        provideMockServices(),
        { provide: DateienService, useClass: DateienDemo },
      ],
    });
    // Mit dem Blob von jsdom kommt Vitest nicht zurecht.
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:beispiel');
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
  });

  it('zeigt zuerst Ordner, dann Dateien, und den Weg zurück', async () => {
    await oeffne();
    expect(zeilen()).toEqual(['Anleitungen', 'Formulare', 'Vorlagen', 'Willkommen.pdf']);

    await oeffne('o2');
    expect(zeilen()).toEqual(['Antrag Alterspension.pdf', 'Checkliste Pension.pdf']);
    const weg = Array.from(seite.querySelectorAll('nav a'), (a) => a.textContent!.trim());
    expect(weg).toEqual(['Dateien', 'Formulare']);
    expect(seite.querySelector('h1')!.textContent).toBe('Pension');
    // PDF öffnet sich in einem neuen Tab.
    const link = seite.querySelector('.liste a.name')!;
    expect([link.getAttribute('href'), link.getAttribute('target')]).toEqual([
      'blob:beispiel',
      '_blank',
    ]);
  });

  it('geht bei einem unbekannten Ordner nach ganz oben', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    await oeffne('gibtsnicht');
    expect(navigate).toHaveBeenCalledWith(['/dateien'], { replaceUrl: true });
  });

  it('meldet unpassende Dateien mit Namen und lädt die anderen hoch', async () => {
    await oeffne();
    const feld = seite.querySelector<HTMLInputElement>('input[type=file]')!;
    const dateien = [new File(['x'], 'virus.exe'), new File(['x'], 'Neu.docx')];
    Object.defineProperty(feld, 'files', { value: dateien });
    feld.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(seite.querySelector('.abgelehnt')!.textContent).toContain('virus.exe');
    expect(zeilen()).toContain('Neu.docx');
  });

  it('findet auch Ordner und beendet die Suche beim Öffnen', async () => {
    await oeffne();
    await suche('form');
    expect(zeilen()).toEqual(['Formulare']);
    expect(seite.querySelector('.liste .ort')!.textContent.trim()).toBe('Dateien');

    seite.querySelector<HTMLElement>('.liste .name')!.click();
    await fixture.whenStable();
    expect(seite.querySelector<HTMLInputElement>('#datei-suche')!.value).toBe('');
    expect(TestBed.inject(Router).url).toBe('/dateien/o1');

    await suche('gibtsnicht');
    expect(seite.querySelector('.liste')!.textContent).toContain('Keine Treffer');
  });

  it('legt eine Datei in den Papierkorb und holt sie mit „Rückgängig“ zurück', async () => {
    await oeffne();
    document.body.append(seite);
    await waehle('Willkommen.pdf', 'Löschen');
    knopf(document.querySelector('app-rueckfrage-dialog')!, 'Löschen').click();
    await fixture.whenStable();
    expect(zeilen()).not.toContain('Willkommen.pdf');
    // Es war die letzte Zeile, der Fokus kommt auf die davor.
    expect(document.activeElement?.textContent).toBe('Vorlagen');

    const meldung = TestBed.inject(MeldungService);
    expect(meldung.meldung()?.text).toBe('In den Papierkorb gelegt');
    meldung.drueckeKnopf();
    await fixture.whenStable();
    expect(zeilen()).toContain('Willkommen.pdf');
    expect(meldung.meldung()?.text).toBe('Wiederhergestellt');
  });

  it('bietet bei einem gelöschten Ordner kein „Rückgängig“ an', async () => {
    await oeffne();
    await waehle('Vorlagen', 'Löschen');
    knopf(document.querySelector('app-rueckfrage-dialog')!, 'Löschen').click();
    await fixture.whenStable();
    expect(zeilen()).not.toContain('Vorlagen');
    expect(TestBed.inject(MeldungService).meldung()?.knopf).toBeUndefined();
  });

  it('zeigt einen vergebenen Namen gleich am Feld', async () => {
    const aendern = vi.spyOn(TestBed.inject(DateienService), 'ordnerAendern');
    await oeffne();
    await waehle('Vorlagen', 'Umbenennen');
    const dialog = document.querySelector('app-name-dialog')!;
    const feld = dialog.querySelector('input')!;
    expect(feld.value.slice(feld.selectionStart!, feld.selectionEnd!)).toBe('Vorlagen');

    const speichere = async (name: string) => {
      feld.value = name;
      feld.dispatchEvent(new Event('input', { bubbles: true }));
      knopf(dialog, 'Speichern').click();
      await fixture.whenStable();
    };
    await speichere('formulare');
    expect(dialog.querySelector('.feld-fehler')!.textContent).toBe(
      'Diesen Namen gibt es hier schon',
    );
    expect(aendern).not.toHaveBeenCalled();

    // Nur die Schreibweise des eigenen Namens zu ändern ist erlaubt.
    await speichere('VORLAGEN');
    expect(zeilen()).toContain('VORLAGEN');
    expect(TestBed.inject(MeldungService).meldung()?.text).toBe('Umbenannt');
  });

  it('verschiebt erst in einen anderen Ordner und sagt, wohin', async () => {
    await oeffne();
    await waehle('Willkommen.pdf', 'Verschieben');
    const dialog = document.querySelector('app-verschieben-dialog')!;
    expect(dialog.textContent).toContain('Willkommen.pdf');
    const los = dialog.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(los.getAttribute('aria-disabled')).toBe('true');
    los.click();
    await fixture.whenStable();
    expect(document.querySelector('app-verschieben-dialog')).not.toBeNull();

    [...dialog.querySelectorAll('label')]
      .find((l) => l.textContent.includes('Vorlagen'))!
      .querySelector('input')!
      .click();
    await fixture.whenStable();
    expect(los.getAttribute('aria-disabled')).toBeNull();
    los.click();
    await fixture.whenStable();
    expect(zeilen()).not.toContain('Willkommen.pdf');
    expect(TestBed.inject(MeldungService).meldung()?.text).toEqual({
      satz: 'verschobenNach',
      werte: { ordner: 'Vorlagen' },
    });
  });

  it('sieht bei einem Ausfall nie wie ein leerer Ordner aus', async () => {
    const dienst = TestBed.inject(DateienService);
    const ausfall = vi.spyOn(dienst, 'dateien').mockReturnValue(EMPTY);
    await oeffne();
    expect(seite.querySelector('.liste')).toBeNull();
    ausfall.mockRestore();
    knopf(seite, 'Noch einmal versuchen').click();
    await fixture.whenStable();
    expect(zeilen()).toContain('Willkommen.pdf');

    // Danach bleibt der alte Stand, aber nur im selben Ordner.
    vi.spyOn(dienst, 'dateien').mockReturnValue(EMPTY);
    await waehle('Vorlagen', 'Löschen');
    knopf(document.querySelector('app-rueckfrage-dialog')!, 'Löschen').click();
    await fixture.whenStable();
    expect(zeilen()).toContain('Willkommen.pdf');
    fixture.componentRef.setInput('ordnerId', 'o1');
    await fixture.whenStable();
    expect(seite.querySelector('.liste')).toBeNull();
    expect(seite.querySelector('app-ladefehler')).not.toBeNull();
  });

  it('lässt den Browser daneben losgelassene Dateien nicht öffnen', async () => {
    await oeffne();
    const lassLos = (types: string[]) => {
      const e = Object.assign(new Event('drop', { bubbles: true, cancelable: true }), {
        dataTransfer: { types, files: [], dropEffect: '' },
      });
      document.body.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(lassLos(['Files'])).toBe(true);
    expect(lassLos(['text/plain'])).toBe(false);
    fixture.destroy();
    expect(lassLos(['Files'])).toBe(false);
  });
});
