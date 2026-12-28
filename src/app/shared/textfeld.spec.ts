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
    eingaben: Record<string, unknown> = {},
  ): Promise<string> {
    const control = new FormControl('', { nonNullable: true });
    const fixture = TestBed.createComponent(Textfeld);
    fixture.componentRef.setInput('label', 'Datum');
    fixture.componentRef.setInput('art', art);
    fixture.componentRef.setInput('control', control);
    for (const [name, w] of Object.entries(eingaben)) fixture.componentRef.setInput(name, w);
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

  it('ergänzt das Jahr nur auf Wunsch', async () => {
    const mit = (wert: string, ergaenzeJahr: string) =>
      tippe('datum', wert, new Event('blur'), undefined, { ergaenzeJahr });
    expect(await mit('17.12', 'naechstes')).toBe('17.12.2026');
    expect(await mit('1.3.80', 'vergangenes')).toBe('01.03.1980');
    expect(await mit('1.3.80', '')).toBe('1.3.80');
  });

  async function zeige(eingaben: Record<string, unknown>) {
    const fixture = TestBed.createComponent(Textfeld);
    fixture.componentRef.setInput('label', 'Feld');
    fixture.componentRef.setInput('control', new FormControl('20,00', [pflicht]));
    for (const [name, wert] of Object.entries(eingaben)) fixture.componentRef.setInput(name, wert);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    return { fixture, seite, feld: seite.querySelector('input')! };
  }

  it('zeigt das Passwort auf Wunsch, der Text bleibt', async () => {
    const { fixture, seite, feld } = await zeige({ art: 'passwort' });
    const auge = seite.querySelector('button')!;
    expect([feld.type, auge.getAttribute('aria-pressed')]).toEqual(['password', 'false']);
    auge.click();
    await fixture.whenStable();
    expect([feld.type, auge.getAttribute('aria-pressed')]).toEqual(['text', 'true']);
    expect(feld.value).toBe('20,00');
    expect(feld.getAttribute('autocapitalize')).toBe('none');
  });

  it('korrigiert von sich aus nichts', async () => {
    const attribute = ({ feld }: { feld: HTMLInputElement }) =>
      ['spellcheck', 'autocorrect', 'autocapitalize'].map((name) => feld.getAttribute(name));
    expect(attribute(await zeige({}))).toEqual(['false', 'off', null]);
    expect(attribute(await zeige({ rechtschreibung: true, gross: 'words' }))).toEqual([
      'true',
      'on',
      'words',
    ]);
  });

  it('zeigt unter dem Feld nur eines: Fehler, Warnung oder Hinweis', async () => {
    const { fixture, seite, feld } = await zeige({ hinweis: 'Donnerstag' });
    const text = () => {
      const absaetze = seite.querySelectorAll('p');
      expect(absaetze).toHaveLength(1);
      expect(feld.getAttribute('aria-describedby')).toBe(absaetze[0].id);
      return absaetze[0].textContent;
    };
    expect(text()).toBe('Donnerstag');
    fixture.componentRef.setInput('warnung', 'Bitte prüfen');
    await fixture.whenStable();
    expect(text()).toBe('Bitte prüfen');
    feld.value = '';
    feld.dispatchEvent(new Event('input'));
    feld.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(text()).toBe('Bitte ausfüllen');
  });

  it('markiert beim Betrag alles, auch nach einem Klick', async () => {
    const { feld } = await zeige({ art: 'betrag' });
    document.body.append(feld);
    const markiert = () => feld.value.slice(feld.selectionStart!, feld.selectionEnd!);
    feld.dispatchEvent(new MouseEvent('mousedown'));
    feld.focus();
    expect(markiert()).toBe('20,00');
    feld.setSelectionRange(1, 1);
    feld.dispatchEvent(new MouseEvent('mouseup'));
    expect(markiert()).toBe('20,00');
    // Ein zweiter Klick setzt den Cursor.
    feld.dispatchEvent(new MouseEvent('mousedown'));
    feld.setSelectionRange(1, 1);
    feld.dispatchEvent(new MouseEvent('mouseup'));
    expect(markiert()).toBe('');
    feld.remove();
  });

  it('lässt unvollständige Eingaben, wie sie sind', async () => {
    expect(await tippe('datum', '31.02.2026', new Event('blur'))).toBe('31.02.2026');
    expect(await tippe('svn', '1237', new Event('blur'))).toBe('1237');
  });
});
