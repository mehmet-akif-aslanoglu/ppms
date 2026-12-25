import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { pflicht } from './pruefungen';
import { Textfeld } from './textfeld';

describe('Textfeld', () => {
  async function tippe(
    art: string,
    wert: string,
    ereignis: Event,
    eingabe: Event = new InputEvent('input'),
  ): Promise<string> {
    const control = new FormControl('', { nonNullable: true });
    const fixture = TestBed.createComponent(Textfeld);
    fixture.componentRef.setInput('label', 'Datum');
    fixture.componentRef.setInput('art', art);
    fixture.componentRef.setInput('control', control);
    await fixture.whenStable();

    const feld: HTMLInputElement = fixture.nativeElement.querySelector('input');
    feld.value = wert;
    feld.dispatchEvent(eingabe);
    feld.dispatchEvent(ereignis);
    return control.value;
  }

  it('ordnet die Eingabe beim Verlassen des Feldes', async () => {
    expect(await tippe('datum', '1.3.2026', new Event('blur'))).toBe('01.03.2026');
    expect(await tippe('svn', '1237010180', new Event('blur'))).toBe('1237 010180');
    expect(await tippe('betrag', '20', new Event('blur'))).toBe('20,00');
  });

  it('setzt beim Datum die Punkte beim Tippen, aber nicht beim Löschen', async () => {
    const egal = new Event('focus');
    expect(await tippe('datum', '05', egal)).toBe('05.');
    expect(await tippe('svn', '05', egal)).toBe('05');
    const loeschen = new InputEvent('input', { inputType: 'deleteContentBackward' });
    expect(await tippe('datum', '05', egal, loeschen)).toBe('05');
  });

  it('ordnet die Eingabe auch bei Enter, bevor das Formular abgeschickt wird', async () => {
    const enter = new KeyboardEvent('keydown', { key: 'Enter' });
    expect(await tippe('datum', '1.3.2026', enter)).toBe('01.03.2026');
  });

  it('setzt bei der SVN nach vier Ziffern das Leerzeichen, aber nicht beim Löschen', async () => {
    const egal = new Event('focus');
    expect(await tippe('svn', '1234', egal)).toBe('1234 ');
    const loeschen = new InputEvent('input', { inputType: 'deleteContentBackward' });
    expect(await tippe('svn', '1234', egal, loeschen)).toBe('1234');
  });

  it('kennzeichnet Pflichtfelder und wählt die passende Tastatur', async () => {
    const fixture = TestBed.createComponent(Textfeld);
    fixture.componentRef.setInput('label', 'Vorname');
    fixture.componentRef.setInput('art', 'tel');
    fixture.componentRef.setInput('control', new FormControl('', [pflicht]));
    await fixture.whenStable();
    const feld: HTMLInputElement = fixture.nativeElement.querySelector('input');
    expect(fixture.nativeElement.querySelector('label').textContent).toContain('*');
    expect(feld.getAttribute('aria-required')).toBe('true');
    expect(feld.type).toBe('tel');
  });

  it('lässt unvollständige Eingaben, wie sie sind', async () => {
    expect(await tippe('datum', '31.02.2026', new Event('blur'))).toBe('31.02.2026');
    expect(await tippe('svn', '1237', new Event('blur'))).toBe('1237');
  });
});
