import { formatSvn, pruefeSvn } from './svn';

describe('SVN-Prüfung', () => {
  it('nimmt eine SVN an, deren letzte 6 Ziffern zum Geburtsdatum passen', () => {
    expect(pruefeSvn('1237 010180', '01.01.1980')).toBeNull();
    expect(pruefeSvn('1237010180', '01.01.1980')).toBeNull();
    expect(pruefeSvn('2744 230574', '23.05.1974')).toBeNull();
  });

  it('verlangt genau 10 Ziffern', () => {
    const meldung = 'SVN muss 10 Ziffern haben';
    expect(pruefeSvn('1237 01018', '01.01.1980')).toBe(meldung);
    expect(pruefeSvn('1237 0101801', '01.01.1980')).toBe(meldung);
    expect(pruefeSvn('1237 01o180', '01.01.1980')).toBe(meldung);
  });

  it('meldet, wenn die SVN nicht zum Geburtsdatum passt', () => {
    const meldung = 'SVN passt nicht zum Geburtsdatum';
    expect(pruefeSvn('1237 010180', '02.01.1980')).toBe(meldung);
    // Tag und Monat vertauscht
    expect(pruefeSvn('1237 031280', '12.03.1980')).toBe(meldung);
  });

  it('ist kein Pflichtfeld', () => {
    expect(pruefeSvn('', '01.01.1980')).toBeNull();
    expect(pruefeSvn('  ', '01.01.1980')).toBeNull();
  });

  it('prüft ohne gültiges Geburtsdatum nur die Länge', () => {
    expect(pruefeSvn('1237 010180', '')).toBeNull();
    expect(pruefeSvn('1237 010180', '31.02.1980')).toBeNull();
    expect(pruefeSvn('123', '')).toBe('SVN muss 10 Ziffern haben');
  });

  it('setzt das Leerzeichen nach den ersten vier Ziffern', () => {
    expect(formatSvn('1237010180')).toBe('1237 010180');
    expect(formatSvn('12 37 01 01 80')).toBe('1237 010180');
    expect(formatSvn('1237')).toBe('1237');
  });
});
