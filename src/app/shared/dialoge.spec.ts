import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { FormControl } from '@angular/forms';
import { DIALOG, DialogRahmen, Rueckfrage, RueckfrageDialog } from './dialoge';
import { pflicht } from './pruefungen';
import { Textfeld } from './textfeld';

const speichern = vi.fn();
const speichert = signal(false);

@Component({
  imports: [DialogRahmen, Textfeld],
  template: `
    <app-dialog-rahmen titel="Test" [speichert]="speichert()" (speichern)="sende()">
      <app-textfeld label="Ort" [control]="ort" />
      <app-textfeld label="Name" [control]="name" />
    </app-dialog-rahmen>
  `,
})
class TestDialog {
  readonly ort = new FormControl('Wien', { nonNullable: true });
  readonly name = new FormControl('', { nonNullable: true, validators: pflicht });
  protected readonly speichert = speichert;
  protected sende(): void {
    this.ort.markAsTouched();
    this.name.markAsTouched();
    speichern();
  }
}

describe('DialogRahmen', () => {
  let dialog: Dialog;
  let ref: DialogRef<unknown, TestDialog>;

  beforeEach(async () => {
    speichern.mockClear();
    speichert.set(false);
    dialog = TestBed.inject(Dialog);
    ref = dialog.open(TestDialog, DIALOG);
    await fertig();
  });
  afterEach(() => dialog.closeAll());

  async function fertig(): Promise<void> {
    TestBed.tick();
    await new Promise((weiter) => setTimeout(weiter));
    TestBed.tick();
  }

  const fenster = () => [...document.querySelectorAll<HTMLElement>('app-dialog-rahmen')];
  const felder = () => [...fenster()[0].querySelectorAll('input')];
  const knopf = (text: string) =>
    [...fenster().at(-1)!.querySelectorAll<HTMLElement>('button')].find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent).trim() === text,
    )!;

  async function klicke(text: string): Promise<void> {
    knopf(text).click();
    await fertig();
  }

  async function tippe(text: string): Promise<void> {
    felder()[1].value = text;
    felder()[1].dispatchEvent(new Event('input', { bubbles: true }));
    await fertig();
  }

  async function taste(key: string, mehr: KeyboardEventInit = {}): Promise<KeyboardEvent> {
    const keyCode = { Escape: 27, Enter: 13 }[key];
    const e = new KeyboardEvent('keydown', {
      key,
      keyCode,
      bubbles: true,
      cancelable: true,
      ...mehr,
    });
    document.activeElement!.dispatchEvent(e);
    await fertig();
    return e;
  }

  it('springt nach „Speichern“ zum ersten Fehler', async () => {
    expect(document.activeElement).toBe(felder()[0]);
    await klicke('Speichern');
    expect(document.activeElement).toBe(felder()[1]);
  });

  it('lässt den Fokus ohne Fehler, wo er ist', async () => {
    await tippe('Test');
    knopf('Speichern').focus();
    await klicke('Speichern');
    expect(document.activeElement).toBe(knopf('Speichern'));
  });

  it('fragt nach einer Eingabe bei Esc, X und einem Klick daneben', async () => {
    await tippe('Test');
    for (const versuch of [
      () => taste('Escape'),
      () => klicke('Schließen'),
      () => document.querySelector<HTMLElement>('.dialog-hintergrund')!.click(),
    ]) {
      await versuch();
      await fertig();
      expect(fenster()).toHaveLength(2);
      expect(fenster()[1].textContent).toContain('Eingaben verwerfen?');
      await klicke('Weiter bearbeiten');
      expect(fenster()).toHaveLength(1);
      expect(felder()[1].value).toBe('Test');
      expect(document.activeElement).toBe(felder()[1]);
    }
    await taste('Escape');
    await klicke('Verwerfen');
    expect(fenster()).toHaveLength(0);
  });

  it('stellt nie zwei Rückfragen übereinander', async () => {
    await tippe('Test');
    await taste('Escape');
    ref.overlayRef.backdropElement!.click();
    await fertig();
    expect(fenster()).toHaveLength(2);
  });

  it('schließt während des Speicherns nur mit „Abbrechen“', async () => {
    for (const vorher of [() => {}, () => tippe('Test')]) {
      await vorher();
      speichert.set(true);
      await fertig();
      await taste('Escape');
      await klicke('Schließen');
      ref.overlayRef.backdropElement!.click();
      await fertig();
      expect(fenster()).toHaveLength(1);
      speichert.set(false);
      await fertig();
    }
    speichert.set(true);
    await fertig();
    await klicke('Abbrechen');
    expect(fenster()).toHaveLength(0);
  });

  it('nimmt eine offene Rückfrage mit, wenn der Dialog von selbst schließt', async () => {
    await tippe('Test');
    await taste('Escape');
    expect(fenster()).toHaveLength(2);
    ref.close();
    await fertig();
    expect(fenster()).toHaveLength(0);
  });

  it('schließt ohne Eingabe bei Esc sofort', async () => {
    await taste('Escape');
    expect(fenster()).toHaveLength(0);
  });

  it('schließt mit „Abbrechen“ immer sofort', async () => {
    await tippe('Test');
    await klicke('Abbrechen');
    expect(fenster()).toHaveLength(0);
  });

  it('speichert mit Strg+Enter genau einmal', async () => {
    const e = await taste('Enter', { ctrlKey: true });
    expect(speichern).toHaveBeenCalledOnce();
    // Sonst schickte der Browser das Formular aus einem einzeiligen Feld noch einmal ab.
    expect(e.defaultPrevented).toBe(true);
  });

  it('sagt erst nach 400 ms, dass gespeichert wird', async () => {
    vi.useFakeTimers();
    const haupt = knopf('Speichern');
    vi.spyOn(haupt, 'offsetWidth', 'get').mockReturnValue(120);
    speichert.set(true);
    TestBed.tick();
    expect(haupt.getAttribute('aria-disabled')).toBe('true');
    vi.advanceTimersByTime(399);
    TestBed.tick();
    expect(haupt.textContent.trim()).toBe('Speichern');
    vi.advanceTimersByTime(1);
    TestBed.tick();
    expect(haupt.textContent.trim()).toBe('Wird gespeichert …');
    expect(haupt.style.minWidth).toBe('120px');
    haupt.click();
    expect(speichern).not.toHaveBeenCalled();
    speichert.set(false);
    TestBed.tick();
    expect(haupt.textContent.trim()).toBe('Speichern');
    vi.useRealTimers();
  });

  async function frage(mehr: Partial<Rueckfrage>): Promise<void> {
    dialog.closeAll();
    const data: Rueckfrage = { titel: 'Löschen?', knopf: 'Löschen', ...mehr };
    dialog.open(RueckfrageDialog, { ...DIALOG, data });
    await fertig();
  }

  it('hat bei einer Rückfrage den Fokus auf „Abbrechen“, Strg+Enter wirkt dort nicht', async () => {
    await frage({});
    expect(document.activeElement).toBe(knopf('Abbrechen'));
    expect(knopf('Löschen').classList).toContain('gefahr');
    await taste('Enter', { ctrlKey: true });
    expect(fenster()).toHaveLength(1);
  });

  it('zeigt mit `gefahr: false` keinen roten Knopf', async () => {
    await frage({ gefahr: false });
    expect(document.activeElement).toBe(knopf('Abbrechen'));
    expect(knopf('Löschen').classList).toContain('primaer');
    expect(knopf('Löschen').classList).not.toContain('gefahr');
  });
});
