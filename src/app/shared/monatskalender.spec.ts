import { Component, inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dialog } from '@angular/cdk/dialog';
import { FormControl } from '@angular/forms';
import { SpracheService } from '../i18n/sprache.service';
import { DialogRahmen } from './dialoge';
import { Textfeld } from './textfeld';

@Component({
  imports: [DialogRahmen, Textfeld],
  template: `
    <app-dialog-rahmen titel="Test">
      <app-textfeld label="Datum" art="datum" [control]="control" />
    </app-dialog-rahmen>
  `,
})
class TestDialog {
  readonly control = inject(FormControl);
}

/** Heute ist der 10.12.2026. */
describe('Kleiner Kalender am Datumsfeld', () => {
  let control: FormControl<string>;
  let fertig: () => Promise<unknown>;
  let fixture: ComponentFixture<Textfeld>;

  afterEach(() => TestBed.inject(Dialog).closeAll());

  async function zeige(wert = '', art = 'datum', kalender = true): Promise<HTMLElement> {
    control = new FormControl(wert, { nonNullable: true });
    fixture = TestBed.createComponent(Textfeld);
    fixture.componentRef.setInput('label', 'Datum');
    fixture.componentRef.setInput('art', art);
    fixture.componentRef.setInput('kalender', kalender);
    fixture.componentRef.setInput('control', control);
    // Nur was im Dokument hängt, lässt sich fokussieren.
    document.body.append(fixture.nativeElement);
    fertig = () => fixture.whenStable();
    await fertig();
    return fixture.nativeElement;
  }

  /** Merkt sich, ob der Kalender dem Formular eine Änderung meldet. */
  function lausche(): () => number {
    let anzahl = 0;
    const zaehle = () => anzahl++;
    document.body.addEventListener('change', zaehle, { once: true });
    return () => anzahl;
  }

  async function oeffne(feld: HTMLElement): Promise<HTMLButtonElement> {
    const knopf = feld.querySelector<HTMLButtonElement>('.zeile button')!;
    knopf.click();
    await vi.waitUntil(offen);
    await fertig();
    return knopf;
  }

  const offen = (): HTMLElement | null => document.querySelector<HTMLElement>('app-monatskalender');
  const titel = () => offen()!.querySelector('strong')!.textContent;
  const tag = (datum: string) => offen()!.querySelector<HTMLElement>(`[data-tag="${datum}"]`)!;
  const fokus = () => (document.activeElement as HTMLElement).dataset['tag'];

  async function taste(key: string): Promise<void> {
    const keyCode = key === 'Escape' ? 27 : 0;
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key, keyCode, bubbles: true, cancelable: true }),
    );
    await fertig();
  }

  it('gibt es nur beim Datum und nicht, wenn er abgeschaltet ist', async () => {
    expect((await zeige()).querySelector('button')).not.toBeNull();
    expect((await zeige('', 'text')).querySelector('button')).toBeNull();
    expect((await zeige('', 'datum', false)).querySelector('button')).toBeNull();
  });

  it('beginnt am Montag, kennzeichnet heute und den gewählten Tag', async () => {
    await oeffne(await zeige('24.12.2026'));
    expect(titel()).toBe('Dezember 2026');
    expect(offen()!.querySelector('.raster span')!.textContent).toMatch(/^Mo/);
    expect(offen()!.querySelector<HTMLElement>('.tag')!.dataset['tag']).toBe('30.11.2026');
    expect(tag('10.12.2026').getAttribute('aria-current')).toBe('date');
    expect(tag('10.12.2026').getAttribute('aria-label')).toContain('Heute');
    expect(offen()!.querySelectorAll('[aria-pressed=true]')).toHaveLength(1);
    expect(tag('24.12.2026').getAttribute('aria-pressed')).toBe('true');
    expect(fokus()).toBe('24.12.2026');
  });

  it('übernimmt den angeklickten Tag, schließt und gibt den Fokus zurück', async () => {
    const gemeldet = lausche();
    const knopf = await oeffne(await zeige('unfertig'));
    expect(titel()).toBe('Dezember 2026');
    offen()!.querySelector<HTMLElement>('[aria-label="Nächster Monat"]')!.click();
    await fertig();
    expect(titel()).toBe('Jänner 2027');
    tag('08.01.2027').click();
    await vi.waitUntil(() => control.value === '08.01.2027');
    expect(control.touched).toBe(true);
    expect(offen()).toBeNull();
    expect(document.activeElement).toBe(knopf);
    expect(gemeldet()).toBe(1);
  });

  it('lässt sich mit der Tastatur bedienen', async () => {
    await oeffne(await zeige('31.01.2027'));
    for (const [key, ziel] of [
      ['PageDown', '28.02.2027'],
      ['PageUp', '28.01.2027'],
      ['ArrowDown', '04.02.2027'],
      ['ArrowLeft', '03.02.2027'],
      ['Home', '01.02.2027'],
      ['ArrowUp', '25.01.2027'],
      ['End', '31.01.2027'],
      ['ArrowRight', '01.02.2027'],
    ]) {
      await taste(key);
      expect(fokus(), key).toBe(ziel);
    }
    expect(control.value).toBe('31.01.2027');
  });

  it('zeigt Tage mit Hinweis blass, sie bleiben wählbar', async () => {
    const feld = await zeige();
    fixture.componentRef.setInput('tagHinweis', (datum: string) =>
      datum === '13.12.2026' ? 'Geschlossen' : null,
    );
    await oeffne(feld);
    expect(offen()!.querySelectorAll('.blass')).toHaveLength(1);
    expect(tag('13.12.2026').getAttribute('aria-label')).toMatch(/2026, Geschlossen$/);
    expect(tag('13.12.2026').title).toBe('Geschlossen');
    expect(tag('14.12.2026').hasAttribute('title')).toBe(false);
    tag('13.12.2026').click();
    await vi.waitUntil(() => control.value === '13.12.2026');
  });

  it('kommt mit einem Tippfehler im Jahr zurecht', async () => {
    for (const wert of ['05.01.1900', '31.12.9999']) {
      await oeffne(await zeige(wert));
      expect(titel()).toBe('Dezember 2026');
      await taste('Escape');
    }
  });

  it('zeigt Monat und Wochentage auch türkisch', async () => {
    TestBed.inject(SpracheService).sprache.set('tr');
    await oeffne(await zeige('24.12.2026'));
    expect(titel()).toBe('Aralık 2026');
    expect(offen()!.querySelector('.raster span')!.textContent).toBe('Pzt');
  });

  it('schließt im Dialog mit Esc nur den Kalender, nicht den Dialog', async () => {
    control = new FormControl('24.12.2026', { nonNullable: true });
    const dialog = TestBed.inject(Dialog);
    const ref = dialog.open(TestDialog, {
      providers: [{ provide: FormControl, useValue: control }],
    });
    fertig = async () => {
      TestBed.tick();
      await new Promise((weiter) => setTimeout(weiter));
    };
    await fertig();
    await oeffne(ref.overlayRef.overlayElement);
    expect(fokus()).toBe('24.12.2026');
    await taste('Escape');
    expect(offen()).toBeNull();
    expect(dialog.openDialogs).toHaveLength(1);
    await taste('Escape');
    expect(dialog.openDialogs).toHaveLength(0);
  });
});
