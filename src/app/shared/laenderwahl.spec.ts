import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { DEMO_MITGLIED } from '../core/demo';
import { LAENDER } from '../core/laender';
import { SpracheService } from '../i18n/sprache.service';
import { Laenderwahl } from './laenderwahl';

describe('Laenderwahl', () => {
  const control = new FormControl('Türkei', { nonNullable: true });

  async function starte() {
    const fixture = TestBed.createComponent(Laenderwahl);
    fixture.componentRef.setInput('label', 'Herkunft');
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('zusatz', ['']);
    await fixture.whenStable();
    const auswahl: HTMLSelectElement = fixture.nativeElement.querySelector('select');
    const namen = () => [...auswahl.options].map((o) => o.text);
    return { fixture, auswahl, namen };
  }

  it('zeigt jedes Land einmal, die häufigen zuerst', async () => {
    const { auswahl, namen } = await starte();
    expect(auswahl.value).toBe('Türkei');
    expect(namen().slice(0, 4)).toEqual(['Keine Angabe', 'Österreich', 'Türkei', 'Afghanistan']);
    expect(new Set(namen()).size).toBe(Object.keys(LAENDER).length + 1);
  });

  it('zeigt türkische Namen, speichert aber immer den deutschen', async () => {
    const { fixture, auswahl, namen } = await starte();
    TestBed.inject(SpracheService).sprache.set('tr');
    await fixture.whenStable();
    expect(namen()).toContain('Almanya');
    expect(auswahl.value).toBe('Türkei');
    auswahl.value = [...auswahl.options].find((o) => o.text === 'Almanya')!.value;
    auswahl.dispatchEvent(new Event('change'));
    expect(control.value).toBe('Deutschland');
    TestBed.inject(SpracheService).sprache.set('de');
  });

  it('kennt die Länder, mit denen das Formular in der Demo ausgefüllt ist', () => {
    const namen = Object.values(LAENDER);
    expect(namen).toContain(DEMO_MITGLIED.staatsangehoerigkeit);
    expect(namen).toContain(DEMO_MITGLIED.herkunft);
  });
});
