import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { Textfeld } from './textfeld';

describe('Textfeld', () => {
  async function tippe(art: string, wert: string, ereignis: Event): Promise<string> {
    const control = new FormControl('', { nonNullable: true });
    const fixture = TestBed.createComponent(Textfeld);
    fixture.componentRef.setInput('label', 'Datum');
    fixture.componentRef.setInput('art', art);
    fixture.componentRef.setInput('control', control);
    await fixture.whenStable();

    const feld: HTMLInputElement = fixture.nativeElement.querySelector('input');
    feld.value = wert;
    feld.dispatchEvent(new Event('input'));
    feld.dispatchEvent(ereignis);
    return control.value;
  }

  it('ordnet die Eingabe beim Verlassen des Feldes', async () => {
    expect(await tippe('datum', '1.3.2026', new Event('blur'))).toBe('01.03.2026');
    expect(await tippe('svn', '1237010180', new Event('blur'))).toBe('1237 010180');
    expect(await tippe('betrag', '20', new Event('blur'))).toBe('20,00');
  });

  it('ordnet die Eingabe auch bei Enter, bevor das Formular abgeschickt wird', async () => {
    const enter = new KeyboardEvent('keydown', { key: 'Enter' });
    expect(await tippe('datum', '1.3.2026', enter)).toBe('01.03.2026');
  });

  it('lässt unvollständige Eingaben, wie sie sind', async () => {
    expect(await tippe('datum', '31.02.2026', new Event('blur'))).toBe('31.02.2026');
    expect(await tippe('svn', '1237', new Event('blur'))).toBe('1237');
  });
});
