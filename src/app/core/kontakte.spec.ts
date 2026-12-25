import { pruefeKontakt } from './kontakte';

describe('Kontakte prüfen', () => {
  it('nimmt Telefonnummern mit 5 bis 15 Ziffern', () => {
    expect(pruefeKontakt('Mobil', '+43 (660) 000-00/00')).toBeNull();
    expect(pruefeKontakt('Festnetz', '01 23, 01 567')).toContain('5 bis 15 Ziffern');
    expect(pruefeKontakt('Festnetz', '01 23456, 01 56789')).toBeNull();
    expect(pruefeKontakt('Arbeit', 'abc')).not.toBeNull();
    expect(pruefeKontakt('Mobil', '43+ 660 000')).not.toBeNull();
    expect(pruefeKontakt('Mobil', '1234567890123456')).not.toBeNull();
  });

  it('prüft bei E-Mail nur die Form, freier Text und leer gehen immer', () => {
    expect(pruefeKontakt('E-Mail', 'a@example.com')).toBeNull();
    for (const falsch of ['abc', 'a@example', 'a@@example.com', 'a b@example.com', 'a@example.c']) {
      expect(pruefeKontakt('E-Mail', falsch)).toContain('E-Mail-Adresse');
    }
    expect(pruefeKontakt('E-Mail', '')).toBeNull();
    expect(pruefeKontakt('Sprache', 'abc')).toBeNull();
  });
});
