import { einJahrSpaeter, liegtZwischen, parseDatum, volleJahre, punkteBeimTippen } from './datum';
import { formatBetrag, formatZahl, parseBetrag } from './zahlen';

describe('Datum und Beträge', () => {
  it('erkennt nur Tage, die es wirklich gibt', () => {
    expect(parseDatum('29.02.2024')).not.toBeNull();
    expect(parseDatum('29.02.2023')).toBeNull();
    expect(parseDatum('31.4.1980')).toBeNull();
    expect(parseDatum('01011980')).toEqual(new Date(1980, 0, 1));
    expect(parseDatum('1980-01-01')).toBeNull();
    expect(parseDatum('01.01.1080')).toBeNull();
  });

  it('zählt volle Jahre erst ab dem Jahrestag', () => {
    expect(volleJahre('17.06.1962', '10.12.2026')).toBe(64);
    expect(volleJahre('10.12.1980', '10.12.2026')).toBe(46);
    expect(volleJahre('11.12.1980', '10.12.2026')).toBe(45);
  });

  it('rechnet ein Jahr weiter, auch im Schaltjahr', () => {
    expect(einJahrSpaeter('10.12.2026')).toBe('10.12.2027');
    expect(einJahrSpaeter('29.02.2028')).toBe('28.02.2029');
  });

  it('vergleicht Zeiträume über Jahresgrenzen, beide Grenzen zählen mit', () => {
    expect(liegtZwischen('31.12.2025', '01.12.2025', '15.01.2026')).toBe(true);
    expect(liegtZwischen('15.01.2026', '01.12.2025', '15.01.2026')).toBe(true);
    expect(liegtZwischen('16.01.2026', '01.12.2025', '15.01.2026')).toBe(false);
  });

  it('formatiert und liest Beträge', () => {
    expect(formatZahl(12345)).toBe('12.345');
    expect(formatBetrag(20)).toBe('20,00\u00a0€');
    expect(parseBetrag('20')).toBe(20);
    expect(parseBetrag('1.020,50')).toBe(1020.5);
    expect(parseBetrag('0')).toBeNull();
    expect(parseBetrag('zwanzig')).toBeNull();
    expect(parseBetrag('999.999,99')).toBe(999999.99);
    expect(parseBetrag('1.000.000')).toBeNull();
  });
});

describe('punkteBeimTippen', () => {
  /** Tippt Zeichen für Zeichen, so wie im Feld. */
  const tippe = (zeichen: string, anfang = '') =>
    [...zeichen].reduce((text, z) => punkteBeimTippen(text + z), anfang);

  it('springt nach zwei Ziffern weiter', () => {
    expect(tippe('05')).toBe('05.');
    expect(tippe('0511')).toBe('05.11.');
    expect(tippe('05111980')).toBe('05.11.1980');
  });

  it('stört nicht, wer die Punkte selbst tippt', () => {
    expect(tippe('05.11.1980')).toBe('05.11.1980');
    expect(tippe('5.1.1980')).toBe('5.1.1980');
  });

  it('macht nach dem Löschen richtig weiter', () => {
    expect(tippe('1', '05')).toBe('05.1');
    expect(tippe('1', '05.11')).toBe('05.11.1');
  });
});
