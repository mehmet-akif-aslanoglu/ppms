import {
  beitragsjahre,
  jahrText,
  markeFuer,
  mitDezember,
  nurEinJahr,
  offeneJahre,
  ohneZahlungText,
  zahlbareJahre,
} from './beitraege';

describe('Beitragsjahre', () => {
  // „Heute“ ist der 10.12.2026.
  const eintritt = (year: number, seit = `01.06.${year}`) => ({
    year,
    seit,
    marks: {},
    beratungen: [] as { datum: string }[],
  });

  const zahlung = (jahr: number, datum: string) => ({
    jahr,
    datum,
    betrag: 59,
    art: 'Bar' as const,
  });

  it('beginnen frühestens 2020', () => {
    for (const year of [2015, 2019, 2020]) {
      expect(beitragsjahre(eintritt(year))).toEqual([2020, 2021, 2022, 2023, 2024, 2025, 2026]);
    }
    expect(offeneJahre(eintritt(2015))[0]).toBe(2020);
    expect(zahlbareJahre(eintritt(2015), '01.06.2026')[0]).toBe(2020);
  });

  it('zeigen ein Jahr davor, wenn dafür gezahlt wurde', () => {
    const m = { ...eintritt(2015), marks: { 2019: 'bezahlt' as const } };
    expect(beitragsjahre(m).slice(0, 2)).toEqual([2019, 2020]);
    expect(beitragsjahre(m)).not.toContain(2018);
  });

  it('zeigen Zahlungen vor dem Jahr der Mitgliedsnummer und keine Lücke davor als offen', () => {
    const m = {
      ...eintritt(2024),
      marks: { 2021: 'bezahlt' as const, 2022: 'teilweise' as const },
    };
    expect(beitragsjahre(m)).toEqual([2021, 2022, 2024, 2025, 2026]);
    expect(markeFuer(m, 2021)).toBe('bezahlt');
    expect(markeFuer(m, 2023)).toBe('vor-eintritt');
    // Vor dem Eintritt ist nur zahlbar, was erst zum Teil bezahlt ist.
    expect(zahlbareJahre(m, '01.06.2026')).toEqual([2022, 2024, 2025, 2026, 2027]);
  });

  describe('nach einer Beratung im selben Jahr', () => {
    const marken = (beratung: string, jahr = 2026, m = eintritt(2020)) =>
      mitDezember({ ...m, beratungen: [{ datum: beratung }] }, { [jahr]: 'bezahlt' }, [
        zahlung(jahr, `05.12.${jahr}`),
      ]);

    it('zählt eine Zahlung im Dezember nur für ein Jahr', () => {
      expect(marken('07.10.2026')).toEqual({ 2026: 'bezahlt' });
    });

    it('ändert eine Beratung am selben Tag, danach oder in einem anderen Jahr nichts', () => {
      for (const tag of ['05.12.2026', '20.12.2026', '07.10.2025']) {
        expect(marken(tag), tag).toEqual({ 2026: 'bezahlt', 2027: 'bezahlt' });
      }
    });

    it('bleiben Jahre vor 2026, wie sie waren', () => {
      expect(marken('07.10.2025', 2025)).toEqual({ 2025: 'bezahlt', 2026: 'bezahlt' });
    });

    it('sind im Dezember beide Jahre einzeln wählbar', () => {
      const m = { ...eintritt(2026), beratungen: [{ datum: '07.10.2026' }] };
      expect(zahlbareJahre(m)).toEqual([2026, 2027]);
      expect(jahrText(m, 2026)).toBe('2026');
      expect(zahlbareJahre({ ...m, beratungen: [] })).toEqual([2026]);
    });

    it('gilt dasselbe nach einem Eintritt im Dezember', () => {
      const m = eintritt(2026, '05.12.2026');
      expect(marken('07.10.2026', 2026, m)).toEqual({ 2026: 'bezahlt' });
      expect(ohneZahlungText({ ...m, beratungen: [] }, 2027)).toBe('bezahlt, Eintritt im Dezember');
    });
  });

  describe('sagen nur dann „jedes Jahr extra“, wenn es stimmt', () => {
    it('nicht nach einem Eintritt im Dezember vor der Beratung', () => {
      const m = { ...eintritt(2026, '02.12.2026'), beratungen: [{ datum: '03.12.2026' }] };
      expect(jahrText(m, 2026, '05.12.2026')).toBe('2026/2027');
      expect(nurEinJahr(m, '05.12.2026')).toBeNull();
    });

    it('nicht, wenn schon vor der Beratung ein Teil gezahlt wurde', () => {
      const m = {
        ...eintritt(2026),
        marks: { 2026: 'teilweise' as const },
        beratungen: [{ datum: '05.12.2026' }],
        zahlungen: [zahlung(2026, '05.12.2026')],
      };
      expect(nurEinJahr(m, '08.12.2026')).toBeNull();
      expect(zahlbareJahre(m, '08.12.2026')).toEqual([2026]);
      const spaeter = { ...m, zahlungen: [zahlung(2026, '06.12.2026')] };
      expect(nurEinJahr(spaeter, '08.12.2026')).toBe(2026);
      expect(zahlbareJahre(spaeter, '08.12.2026')).toEqual([2026, 2027]);
    });
  });

  it('lassen sich nur so weit zahlen, wie der Beitrag feststeht', () => {
    const m = { ...eintritt(2026), marks: { 2026: 'bezahlt' as const, 2027: 'bezahlt' as const } };
    expect(zahlbareJahre(m)).toEqual([]);
  });
});
