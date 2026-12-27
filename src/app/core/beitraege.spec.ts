import { beitragsjahre, markeFuer, offeneJahre, zahlbareJahre } from './beitraege';

describe('Beitragsjahre', () => {
  // „Heute“ ist der 10.12.2026.
  const eintritt = (year: number, seit = `01.06.${year}`) => ({ year, seit, marks: {} });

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
});
