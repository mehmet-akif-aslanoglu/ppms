import { TR } from './tr';
import { TR_BACKEND } from './tr-backend';
import { SAETZE, SatzName, bildeSatz } from './saetze';

const platzhalter = (satz: string): string[] =>
  [...satz.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('Satz-Übersetzungen', () => {
  it('verwendet „yaş“ nur beim Alter', () => {
    expect(bildeSatz('alter', 'tr', { n: 64 })).toBe('64 yaş');
    const mitYas = Object.entries(SAETZE).filter(([, satz]) => satz.tr.includes('yaş'));
    expect(mitYas.map(([name]) => name)).toEqual(['alter', 'alterEins']);
  });

  it('setzt mehrere Werte in den ganzen Satz ein', () => {
    const werte = { jahr: 2026, betrag: '20,00 €', datum: '10.12.2026' };
    expect(bildeSatz('beitragBar', 'de', werte)).toBe(
      'Mitgliedsbeitrag 2026: 20,00 €, bar bezahlt am 10.12.2026',
    );
    expect(bildeSatz('beitragBar', 'tr', werte)).toBe(
      '2026 üyelik aidatı: 20,00 €, 10.12.2026 tarihinde nakit ödendi',
    );
    expect(bildeSatz('jahreBezahlt', 'tr', { n: 7, gesamt: 8 })).toBe('Ödenen yıl: 7 / 8');
  });

  it('hat in beiden Sprachen dieselben Platzhalter', () => {
    for (const name of Object.keys(SAETZE) as SatzName[]) {
      expect(platzhalter(SAETZE[name].tr), name).toEqual(platzhalter(SAETZE[name].de));
    }
  });

  it('kennt jeden Monatsnamen, den der Server als Zeitraum schickt, auch auf Türkisch', () => {
    const monate =
      'Jänner Februar März April Mai Juni Juli August September Oktober November Dezember';
    for (const monat of monate.split(' '))
      expect(TR[monat] ?? TR_BACKEND[monat], monat).toBeTruthy();
  });
});
