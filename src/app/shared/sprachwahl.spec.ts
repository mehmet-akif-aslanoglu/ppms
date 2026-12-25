import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { Sprachwahl } from './sprachwahl';

describe('Sprachwahl', () => {
  it('lässt mehrere anklicken und behält unbekannte Sprachen unter „Andere“', async () => {
    const control = new FormControl('Türkisch, Urdu', { nonNullable: true });
    const fixture = TestBed.createComponent(Sprachwahl);
    fixture.componentRef.setInput('control', control);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const kaestchen = [...seite.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
    const andere = seite.querySelector<HTMLInputElement>('input[type=text]')!;

    expect(kaestchen.filter((k) => k.checked).length).toBe(1);
    expect(andere.value).toBe('Urdu');
    expect(control.value).toBe('Türkisch, Urdu'); // unverändert, solange nichts geklickt wird

    kaestchen[0].click(); // Deutsch
    await fixture.whenStable();
    expect(control.value).toBe('Türkisch, Deutsch, Urdu');
    andere.value = '';
    andere.dispatchEvent(new Event('input'));
    expect(control.value).toBe('Türkisch, Deutsch');

    control.setValue('Persisch'); // z. B. „Alles löschen“
    await fixture.whenStable();
    expect(kaestchen.filter((k) => k.checked).length).toBe(1);
  });
});
