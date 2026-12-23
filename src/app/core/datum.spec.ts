import { liegtZwischen, parseDatum, volleJahre } from './datum';
import { formatBetrag, formatZahl, parseBetrag } from './zahlen';

describe('Datum und Beträge', () => {
  it('erkennt nur Tage, die es wirklich gibt', () => {
    expect(parseDatum('29.02.2024')).not.toBeNull();
    expect(parseDatum('29.02.2023')).toBeNull();
    expect(parseDatum('31.4.1980')).toBeNull();
    expect(parseDatum('01011980')).toEqual(new Date(1980, 0, 1));
    expect(parseDatum('1980-01-01')).toBeNull();
  });

  it('zählt volle Jahre erst ab dem Jahrestag', () => {
    expect(volleJahre('17.06.1962', '10.12.2026')).toBe(64);
    expect(volleJahre('10.12.1980', '10.12.2026')).toBe(46);
    expect(volleJahre('11.12.1980', '10.12.2026')).toBe(45);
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
  });
});
