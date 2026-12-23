import { csvText, csvZelle } from './csv';

describe('CSV-Export', () => {
  it('beginnt mit BOM, trennt mit Semikolon und beendet Zeilen mit CRLF', () => {
    const csv = csvText([
      ['Vorname', 'Nachname'],
      ['Şükrü', 'Özgür'],
    ]);
    expect(csv).toBe('\uFEFFVorname;Nachname\r\nŞükrü;Özgür\r\n');
  });

  it('entschärft Zellen, die Excel als Formel lesen würde', () => {
    expect(csvZelle('=1+1')).toBe("'=1+1");
    expect(csvZelle('+43 660 000 11 22')).toBe("'+43 660 000 11 22");
    expect(csvZelle('-5')).toBe("'-5");
    expect(csvZelle('@SUMME(A1)')).toBe("'@SUMME(A1)");
    expect(csvZelle('e.kirsoy@example.com')).toBe('e.kirsoy@example.com');
  });

  it('setzt Zellen mit Semikolon, Anführungszeichen oder Umbruch in Anführungszeichen', () => {
    expect(csvZelle('Huber; Sohn')).toBe('"Huber; Sohn"');
    expect(csvZelle('Café "Wien"')).toBe('"Café ""Wien"""');
    expect(csvZelle('eins\nzwei')).toBe('"eins\nzwei"');
    expect(csvZelle('=A1;B1')).toBe('"\'=A1;B1"');
  });
});
