import { Member } from './models';
import { klein, passtZuFilter, passtZurSuche, teileTreffer } from './suche';

const mitglied = (vorname: string, nachname: string): Member => ({
  year: 2019,
  num: 200716,
  vorname,
  nachname,
  geburt: '17.06.1962',
  svn: '4736 170662',
  plz: '1100',
  ort: 'Wien',
  marks: {},
  status: 'Aktiv',
  seit: '21.05.2019',
});
const leer = { vorname: '', nachname: '', svn: '', nr: '' };

describe('Türkische Suche', () => {
  it('behandelt İ/i und I/ı als Paare', () => {
    expect(klein('İSMAİL')).toBe('ismail');
    expect(klein('KIRDAL')).toBe('kırdal');
  });

  it('findet Namen unabhängig von Groß- und Kleinschreibung', () => {
    const kirdal = mitglied('Nalan', 'Kırdal');
    expect(passtZuFilter(kirdal, { ...leer, nachname: 'kırdal' })).toBe(true);
    expect(passtZuFilter(kirdal, { ...leer, nachname: 'KIRDAL' })).toBe(true);
    const ismail = mitglied('İsmail', 'Arıkol');
    expect(passtZuFilter(ismail, { ...leer, vorname: 'ismail' })).toBe(true);
    expect(passtZuFilter(ismail, { ...leer, vorname: 'İSM' })).toBe(true);
    expect(passtZuFilter(ismail, { ...leer, vorname: 'ISMAIL' })).toBe(true);
  });

  it('findet Namen in der Liste auch ohne türkische Sonderzeichen', () => {
    const kirdal = mitglied('Nalan', 'Kırdal');
    expect(passtZuFilter(kirdal, { ...leer, nachname: 'kirdal' })).toBe(true);
    expect(passtZuFilter(kirdal, { ...leer, nachname: 'kirdem' })).toBe(false);
  });

  it('findet Teiltreffer und ignoriert Leerzeichen am Rand', () => {
    expect(passtZuFilter(mitglied('Esra', 'Kırdemir'), { ...leer, nachname: ' dem ' })).toBe(true);
    expect(passtZuFilter(mitglied('Esra', 'Kırdemir'), { ...leer, nachname: 'Kırdal' })).toBe(
      false,
    );
  });

  it('vergleicht bei SVN und Mitgliedsnummer nur die Ziffern', () => {
    const m = mitglied('Erdal', 'Kırsoy');
    expect(passtZuFilter(m, { ...leer, svn: '4736170662' })).toBe(true);
    expect(passtZuFilter(m, { ...leer, svn: '36 17' })).toBe(true);
    expect(passtZuFilter(m, { ...leer, nr: '2019-200716' })).toBe(true);
    expect(passtZuFilter(m, { ...leer, nr: '716' })).toBe(true);
    expect(passtZuFilter(m, { ...leer, nr: '717' })).toBe(false);
    expect(passtZuFilter(m, { ...leer, nr: 'abc' })).toBe(false);
  });

  it('verlangt, dass alle Filter passen', () => {
    const m = mitglied('Erdal', 'Kırsoy');
    expect(passtZuFilter(m, { ...leer, vorname: 'erd', nachname: 'kır' })).toBe(true);
    expect(passtZuFilter(m, { ...leer, vorname: 'erd', nachname: 'kumsal' })).toBe(false);
  });

  it('sucht mit Strg+K in Name, SVN und Mitgliedsnummer', () => {
    const m = mitglied('Erdal', 'Kırsoy');
    for (const eingabe of ['kırsoy erdal', 'ERDAL', '4736 17', '2019 200716', 'kırsoy 4736', '']) {
      expect(passtZurSuche(m, eingabe), eingabe).toBe(true);
    }
    // Auf deutschen Tastaturen fehlen ı, ş und ğ.
    expect(passtZurSuche(m, 'kirsoy')).toBe(true);
    for (const eingabe of ['mehmet', '9999', 'kırsoy 9999']) {
      expect(passtZurSuche(m, eingabe), eingabe).toBe(false);
    }
  });

  it('teilt den Namen rund um den Treffer', () => {
    expect(teileTreffer('Kırdal', 'KIR')).toEqual({ vor: '', treffer: 'Kır', nach: 'dal' });
    expect(teileTreffer('Kırdal', 'kir')).toEqual({ vor: '', treffer: 'Kır', nach: 'dal' });
    expect(teileTreffer('İsmail', 'i')).toEqual({ vor: '', treffer: 'İ', nach: 'smail' });
    expect(teileTreffer('Kumsal', 'xyz')).toEqual({ vor: 'Kumsal', treffer: '', nach: '' });
    expect(teileTreffer('Kumsal', '')).toEqual({ vor: 'Kumsal', treffer: '', nach: '' });
  });
});
