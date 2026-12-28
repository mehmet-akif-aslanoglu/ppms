import {
  formatSvn,
  passtZumGeburtsdatum,
  pruefeSvn,
  leerzeichenBeimTippen,
  pruefzifferStimmt,
} from './svn';

describe('SVN-Prüfung', () => {
  it('nimmt eine SVN mit 10 Ziffern an, deren letzte 6 zum Geburtsdatum passen', () => {
    for (const [svn, geburt] of [
      ['1237 010180', '01.01.1980'],
      ['1237010180', '01.01.1980'],
      ['2744 230574', '23.05.1974'],
    ]) {
      expect(pruefeSvn(svn)).toBeNull();
      expect(passtZumGeburtsdatum(svn, geburt)).toBe(true);
    }
  });

  it('verlangt genau 10 Ziffern', () => {
    const meldung = 'SVN muss 10 Ziffern haben';
    expect(pruefeSvn('1237 01018')).toBe(meldung);
    expect(pruefeSvn('1237 0101801')).toBe(meldung);
    expect(pruefeSvn('1237 01o180')).toBe(meldung);
    expect(pruefeSvn('123')).toBe(meldung);
  });

  it('erkennt, wenn die SVN nicht zum Geburtsdatum passt, lässt sie aber gelten', () => {
    expect(passtZumGeburtsdatum('1237 010180', '02.01.1980')).toBe(false);
    // Tag und Monat vertauscht
    expect(passtZumGeburtsdatum('1237 031280', '12.03.1980')).toBe(false);
    expect(pruefeSvn('1237 031280')).toBeNull();
  });

  it('ist kein Pflichtfeld', () => {
    expect(pruefeSvn('')).toBeNull();
    expect(pruefeSvn('  ')).toBeNull();
    expect(passtZumGeburtsdatum('', '01.01.1980')).toBe(true);
  });

  it('vergleicht ohne gültiges Geburtsdatum oder vollständige SVN nichts', () => {
    expect(passtZumGeburtsdatum('1237 010180', '')).toBe(true);
    expect(passtZumGeburtsdatum('1237 010180', '31.02.1980')).toBe(true);
    expect(passtZumGeburtsdatum('123', '01.01.1980')).toBe(true);
  });

  it('setzt das Leerzeichen nach den ersten vier Ziffern', () => {
    expect(formatSvn('1237010180')).toBe('1237 010180');
    expect(formatSvn('12 37 01 01 80')).toBe('1237 010180');
    expect(formatSvn('1237')).toBe('1237');
    expect(formatSvn('1237-010180')).toBe('1237 010180');
    expect(formatSvn('1237/01.01.80')).toBe('1237 010180');
    expect(pruefeSvn('1237-010180')).toBeNull();
  });
});

describe('Prüfziffer und Leerzeichen', () => {
  // Erfunden: Laufnummer 123, Geburtstag 02.01.1980, die Prüfziffer 4 ausgerechnet.
  it('erkennt eine falsche Prüfziffer', () => {
    expect(pruefzifferStimmt('1234 020180')).toBe(true);
    expect(pruefzifferStimmt('1237 020180')).toBe(false);
    expect(pruefzifferStimmt('123')).toBe(true);
  });

  it('setzt das Leerzeichen beim Tippen nur einmal', () => {
    expect(leerzeichenBeimTippen('123')).toBe('123');
    expect(leerzeichenBeimTippen('1234')).toBe('1234 ');
    expect(leerzeichenBeimTippen('1234  ')).toBe('1234 ');
    expect(leerzeichenBeimTippen('12340')).toBe('1234 0');
    expect(leerzeichenBeimTippen('1234-')).toBe('1234 ');
    expect(leerzeichenBeimTippen('1234 01.')).toBe('1234 01');
  });
});
