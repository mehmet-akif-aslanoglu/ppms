import { PERSONEN } from './mock/beispielpersonen';
import { Sperre, Termin, TerminStatus } from './models';
import {
  endeVon,
  freieZeiten,
  ganzeWoche,
  hatBegonnen,
  inOeffnungszeit,
  istFrei,
  kalenderwoche,
  mitAnwesenden,
  monatsraster,
  istOeffnungstag,
  naechsterOeffnungstag,
  nebeneinander,
  nichtErschienen,
  oeffnungstagAus,
  oeffnungswoche,
  oeffnungszeit,
  tagAus,
  ueberschneidenSich,
  unpassende,
  wochentageMitTermin,
} from './termine';

const [DEFNE, TANER, , , SELIN] = PERSONEN.map((p) => p.id);
const ZWEI = PERSONEN.slice(0, 2);

const termin = (von: string, dauer: number, beraterId = '') => ({ von, dauer, beraterId });

/** Alle da, nichts gesperrt. */
const ALLE = { anwesend: PERSONEN, rezeptionId: '', sperren: [] };

const sperre = (zeit: Sperre['zeit']): Sperre => ({
  id: 's',
  von: '10.12.2026',
  bis: '10.12.2026',
  zeit,
  grund: 'Keine Termine',
  notiz: '',
});

describe('Termine', () => {
  it('rechnet das Ende über die volle Stunde', () => {
    expect(endeVon({ von: '09:45', dauer: 45 })).toBe('10:30');
  });

  it('lässt Termine direkt aneinander zu, aber nicht ineinander', () => {
    const a = { von: '09:00', dauer: 60 };
    expect(ueberschneidenSich(a, { von: '10:00', dauer: 30 })).toBe(false);
    expect(ueberschneidenSich(a, { von: '09:45', dauer: 30 })).toBe(true);
    expect(ueberschneidenSich(a, { von: '08:30', dauer: 120 })).toBe(true);
  });

  it('bietet nur Zeiten an, die ganz in die Lücke und zwischen 8 und 17 Uhr passen', () => {
    const wunsch = { dauer: 30, beraterId: DEFNE };
    const zeiten = freieZeiten(wunsch, [termin('08:30', 8 * 60, DEFNE)], ALLE);
    expect(zeiten).toEqual(['08:00', '16:30']);
    expect(freieZeiten({ ...wunsch, dauer: 60 }, [], ALLE).at(-1)).toBe('16:00');
    expect(freieZeiten(wunsch, [termin('08:00', 540, DEFNE)], ALLE)).toEqual([]);
  });

  it('erlaubt so viele Termine gleichzeitig, wie es Berater:innen gibt', () => {
    const fastVoll = PERSONEN.slice(1).map(() => termin('09:00', 60));
    expect(istFrei(termin('09:00', 60), fastVoll, ALLE)).toBe(true);
    const voll = [...fastVoll, termin('09:30', 60)];
    expect(istFrei(termin('09:00', 60), voll, ALLE)).toBe(false);
    expect(istFrei(termin('09:00', 30), voll, ALLE)).toBe(true);
    expect(istFrei(termin('10:00', 60), voll, ALLE)).toBe(true);
    // Auch eine feste Person geht nicht, wenn alle für allgemeine Termine gebraucht werden.
    expect(istFrei(termin('09:30', 30, DEFNE), voll, ALLE)).toBe(false);
  });

  it('belegt eine feste Person nur einmal', () => {
    const eigene = [termin('09:00', 30, DEFNE)];
    expect(istFrei(termin('09:00', 30, DEFNE), eigene, ALLE)).toBe(false);
    expect(istFrei(termin('09:00', 30, TANER), eigene, ALLE)).toBe(true);
    expect(istFrei(termin('09:00', 30), eigene, ALLE)).toBe(true);
  });

  it('stellt gleichzeitige Termine nebeneinander', () => {
    const plaetze = nebeneinander([
      { von: '09:00', dauer: 60 },
      { von: '09:30', dauer: 60 },
      { von: '10:00', dauer: 30 },
      { von: '11:00', dauer: 30 },
    ]);
    expect(plaetze.map((p) => [p.spur, p.spuren])).toEqual([
      [0, 2],
      [1, 2],
      [0, 2],
      [0, 1],
    ]);
  });

  it('baut den Monat aus sechs ganzen Wochen und kennt die Kalenderwoche', () => {
    const tage = monatsraster('23.12.2026');
    expect([tage[0], tage[1], tage[41]]).toEqual(['30.11.2026', '01.12.2026', '10.01.2027']);
    expect(['30.11.2026', '31.12.2026', '03.01.2027', '04.01.2027'].map(kalenderwoche)).toEqual([
      49, 53, 53, 1,
    ]);
  });

  it('überspringt Sonntag und Montag, auch über Monat und Jahr', () => {
    expect(naechsterOeffnungstag('12.12.2026', 1)).toBe('15.12.2026');
    expect(naechsterOeffnungstag('15.12.2026', -1)).toBe('12.12.2026');
    expect(['12.12.2026', '13.12.2026', '14.12.2026'].map(istOeffnungstag)).toEqual([
      true,
      false,
      false,
    ]);
    expect(oeffnungswoche('03.01.2027')).toEqual([
      '29.12.2026',
      '30.12.2026',
      '31.12.2026',
      '01.01.2027',
      '02.01.2027',
    ]);
  });

  it('liest auch Montag und Sonntag aus der Adresse', () => {
    expect(tagAus('13.12.2026')).toBe('13.12.2026');
    expect(tagAus('14.12.2026')).toBe('14.12.2026');
    expect(tagAus('Unsinn')).toBe('10.12.2026');
    expect(oeffnungstagAus('13.12.2026')).toBe('15.12.2026');
  });

  it('zeigt Montag und Sonntag in der Woche nur mit geplantem Termin, jeden Tag für sich', () => {
    const woche = ganzeWoche('20.12.2026');
    expect([woche[0], woche[6], woche.length]).toEqual(['14.12.2026', '20.12.2026', 7]);
    const am = (datum: string, status: TerminStatus = 'Geplant') => ({ datum, status });
    const diBisSa = oeffnungswoche('14.12.2026');
    const [montag, sonntag] = [woche[0], woche[6]];
    expect(wochentageMitTermin(woche, [])).toEqual(diBisSa);
    expect(wochentageMitTermin(woche, [am(montag)])).toEqual([montag, ...diBisSa]);
    expect(wochentageMitTermin(woche, [am(sonntag)])).toEqual([...diBisSa, sonntag]);
    expect(wochentageMitTermin(woche, [am(montag), am(sonntag)])).toEqual(woche);
    expect(wochentageMitTermin(woche, [am(montag, 'Abgesagt')])).toEqual(diBisSa);
  });

  it('kennt die Öffnungszeit für jeden Wochentag', () => {
    // Montag bis Sonntag
    const woche = Array.from({ length: 7 }, (_, i) => oeffnungszeit(`${14 + i}.12.2026`));
    const diBisFr = { von: '09:00', bis: '13:00' };
    expect(woche).toEqual([
      null,
      diBisFr,
      diBisFr,
      diBisFr,
      diBisFr,
      { von: '10:00', bis: '15:00' },
      null,
    ]);
  });

  it('erkennt Termine, die nicht ganz in der Öffnungszeit liegen', () => {
    const passt = (datum: string, von: string) => inOeffnungszeit(datum, { von, dauer: 20 });
    const [freitag, samstag, sonntag] = ['11.12.2026', '12.12.2026', '13.12.2026'];
    expect(passt(freitag, '09:00')).toBe(true);
    expect(passt(freitag, '08:50')).toBe(false);
    expect(passt(freitag, '12:40')).toBe(true);
    expect(passt(freitag, '12:50')).toBe(false);
    expect(passt(samstag, '09:00')).toBe(false);
    expect(passt(samstag, '10:00')).toBe(true);
    expect(passt(samstag, '14:40')).toBe(true);
    expect(passt(samstag, '14:50')).toBe(false);
    expect(passt(sonntag, '10:00')).toBe(false);
  });

  it('richtet sich nach dem Dienstplan', () => {
    const plan = { anwesend: ZWEI, rezeptionId: '', sperren: [] };
    const einer = [termin('09:00', 30)];
    expect(istFrei(termin('09:00', 30), einer, plan)).toBe(true);
    expect(istFrei(termin('09:00', 30, SELIN), [], plan)).toBe(false);
    expect(istFrei(termin('09:00', 30), [...einer, ...einer], plan)).toBe(false);
    expect(istFrei(termin('09:00', 30), [], { ...plan, anwesend: [] })).toBe(false);
  });

  it('rechnet die Rezeption nicht als frei', () => {
    const plan = { anwesend: ZWEI, rezeptionId: DEFNE, sperren: [] };
    const eigener = termin('09:00', 30, DEFNE);
    expect(istFrei(termin('09:00', 30), [], plan)).toBe(true);
    expect(istFrei(eigener, [], plan)).toBe(false);
    expect(istFrei(termin('09:00', 30), [termin('09:00', 30)], plan)).toBe(false);
    expect(unpassende([eigener], plan)).toEqual([eigener]);
  });

  it('zählt zu den Aktiven, wer an dem Tag da war und inzwischen nicht mehr aktiv ist', () => {
    const [eins, zwei, alt] = [...ZWEI, { id: 'p9', name: ZWEI[0].name }];
    expect(mitAnwesenden([eins, zwei], [{ anwesend: [zwei, alt] }, { anwesend: [alt] }])).toEqual([
      eins,
      zwei,
      alt,
    ]);
    expect(mitAnwesenden([eins], [])).toEqual([eins]);
  });

  it('bietet in gesperrten Zeiten nichts an', () => {
    const nachmittag = {
      anwesend: PERSONEN,
      rezeptionId: '',
      sperren: [sperre({ von: '10:00', bis: '17:00' })],
    };
    const zeiten = freieZeiten({ dauer: 20, beraterId: '' }, [], nachmittag);
    expect([zeiten[0], zeiten.at(-1)]).toEqual(['08:00', '09:40']);
    const ganzerTag = { anwesend: PERSONEN, rezeptionId: '', sperren: [sperre(null)] };
    expect(freieZeiten({ dauer: 20, beraterId: '' }, [], ganzerTag)).toEqual([]);
    const termine = [termin('09:00', 30), termin('09:45', 30)];
    expect(unpassende(termine, nachmittag)).toEqual([termine[1]]);
  });

  it('zählt „Nicht erschienen“ nur aus den letzten 12 Monaten', () => {
    const am = (datum: string, anwesenheit: Termin['anwesenheit'] = 'Nicht erschienen') => ({
      datum,
      anwesenheit,
    });
    const termine = [am('10.12.2025'), am('09.12.2025'), am('09.12.2026'), am('08.12.2026', '')];
    expect(nichtErschienen(termine)).toBe(2);
    expect(nichtErschienen([am('01.12.2026', 'Erschienen')])).toBe(0);
  });

  it('beginnt genau zur angegebenen Uhrzeit', () => {
    const beginnt = (datum: string, von: string) => hatBegonnen({ datum, von });
    expect(beginnt('10.12.2026', '10:30')).toBe(true);
    expect(beginnt('10.12.2026', '10:40')).toBe(false);
    expect(beginnt('09.12.2026', '16:00')).toBe(true);
    expect(beginnt('11.12.2026', '08:00')).toBe(false);
  });
});
