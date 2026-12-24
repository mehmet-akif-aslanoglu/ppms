import { Termin, Verweis } from './models';
import {
  LEER,
  MAX_ZEICHEN,
  VERWEIS,
  ausloeser,
  ausschnitt,
  enthaeltWoerter,
  ersetze,
  istAbgelaufen,
  naechsteZuerst,
  teile,
  zuLang,
} from './nachrichten';

const person = (id: string): Verweis => ({ art: 'mitglied', id, name: id });
const [a, b, c] = ['a', 'b', 'c'].map(person);

describe('Nachrichten', () => {
  it('zerlegt eine Nachricht in Text und Verweise', () => {
    expect(teile({ text: `${VERWEIS} und ${VERWEIS}${VERWEIS}!`, verweise: [a, b, c] })).toEqual([
      a,
      ' und ',
      b,
      c,
      '!',
    ]);
    expect(teile(LEER)).toEqual([]);
  });

  it('hält Text und Verweise beim Ersetzen zusammen', () => {
    const alt = { text: `x${VERWEIS}y${VERWEIS}z`, verweise: [a, b] };
    expect(ersetze(alt, 1, 2, LEER)).toEqual({ text: `xy${VERWEIS}z`, verweise: [b] });
    expect(ersetze(alt, 2, 3, { text: VERWEIS, verweise: [c] })).toEqual({
      text: `x${VERWEIS}${VERWEIS}${VERWEIS}z`,
      verweise: [a, c, b],
    });
    expect(ausschnitt(alt, 2, 4)).toEqual({ text: `y${VERWEIS}`, verweise: [b] });
  });

  it('erkennt / und \\ nur am Anfang eines Wortes', () => {
    expect(ausloeser('/')).toEqual({ art: 'termin', suche: '', von: 0 });
    expect(ausloeser('Bitte \\erdal k')).toEqual({ art: 'mitglied', suche: 'erdal k', von: 6 });
    expect(ausloeser('Zeile\n/di')).toEqual({ art: 'termin', suche: 'di', von: 6 });
    for (const text of ['', 'und/oder', '24/7', '10/12', '/ ', 'a / b', `${VERWEIS}/`, '/a\nb']) {
      expect(ausloeser(text), text).toBeNull();
    }
  });

  it('findet Wörter in beliebiger Reihenfolge und ohne türkische Sonderzeichen', () => {
    expect(enthaeltWoerter('Nalan Kırdal, Pension', 'pension kirdal')).toBe(true);
    expect(enthaeltWoerter('Nalan Kırdal', '')).toBe(true);
    expect(enthaeltWoerter('Nalan Kırdal', 'kirdal miete')).toBe(false);
  });

  it('zeigt kommende Termine vor den vergangenen', () => {
    const termin = (datum: string, von: string) => ({ datum, von }) as Termin;
    const [gestern, frueher, gleich, morgen] = [
      termin('09.12.2026', '12:00'),
      termin('10.12.2026', '09:00'),
      termin('10.12.2026', '10:30'),
      termin('11.12.2026', '09:00'),
    ];
    expect(naechsteZuerst([gestern, morgen, frueher, gleich])).toEqual([
      gleich,
      morgen,
      frueher,
      gestern,
    ]);
  });

  it('löscht nach genau einem Jahr', () => {
    expect(istAbgelaufen('11.12.2025')).toBe(false);
    expect(istAbgelaufen('10.12.2025')).toBe(true);
  });

  it('zählt höchstens 4.000 Zeichen, ein Emoji ist eines', () => {
    expect(zuLang({ text: '🙂'.repeat(MAX_ZEICHEN), verweise: [] })).toBe(false);
    expect(zuLang({ text: 'a'.repeat(MAX_ZEICHEN + 1), verweise: [] })).toBe(true);
  });
});
