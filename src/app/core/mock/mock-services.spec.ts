import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beitragsjahre, markeFuer } from '../beitraege';
import { sortierwert } from '../datum';
import { heute } from '../heute';
import { NeuesMitglied, memberKey } from '../models';
import { MemberService, ReportService, StatsService } from '../services';
import { nurZiffern, pruefeSvn } from '../svn';
import { MockStore } from './mock-store';
import { provideMockServices } from './mock-services';

const neu = (beitragsjahr: number): NeuesMitglied => ({
  titel: '',
  geschlecht: 'divers',
  vorname: 'Test',
  nachname: 'Muster',
  geburt: '01.01.1980',
  svn: '1237 010180',
  staatsangehoerigkeit: '',
  herkunft: '',
  strasse: 'Musterstraße 1',
  tuer: '2/7',
  plz: '1100',
  ort: 'Wien',
  land: 'Österreich',
  kontakte: [
    { art: 'Mobil', wert: '+43 660 1' },
    { art: 'Mobil', wert: '+43 660 2' },
    { art: 'Festnetz', wert: '01 234' },
  ],
  quelle: 'Internet',
  antragUnterschrieben: true,
  antragDatei: null,
  zahlung: { jahr: beitragsjahr, datum: heute(), betrag: 20, art: 'Bar' },
});

describe('Mock-Services', () => {
  let members: MemberService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    members = TestBed.inject(MemberService);
  });

  it('Beispieldaten sind stimmig: 23 Beratungen bei Erdal, nichts vor dem Eintritt oder in der Zukunft', () => {
    for (const { member, detail } of TestBed.inject(MockStore).start) {
      if (member.num === 200716) {
        expect(detail.beratungen.length).toBe(23);
        expect(detail.beratungen.filter((b) => b.datum.endsWith('2026')).length).toBe(4);
      }
      const daten = detail.beratungen.map((b) => sortierwert(b.datum));
      expect(daten, member.nachname).toEqual([...daten].sort().reverse());
      for (const { datum } of [...detail.beratungen, ...detail.payments]) {
        expect(sortierwert(datum) >= sortierwert(member.seit), `${member.num} ${datum}`).toBe(true);
        expect(sortierwert(datum) <= sortierwert(heute()), `${member.num} ${datum}`).toBe(true);
      }
      const bezahlt = beitragsjahre(member).filter((j) => markeFuer(member, j) === 'bezahlt');
      expect(detail.payments.map((p) => p.jahr).sort(), member.nachname).toEqual(bezahlt);
    }
  });

  it('merkt sich die zuletzt geöffneten Mitglieder: neueste zuerst, jedes einmal, höchstens 5', async () => {
    const zuletzt = async () =>
      (await firstValueFrom(members.zuletztGeoeffnet())).map((m) => memberKey(m));
    const oeffne = (key: string) => firstValueFrom(members.get(key));
    const keys = TestBed.inject(MockStore).start.map((a) => memberKey(a.member));
    expect(await zuletzt()).toEqual([]);

    for (const key of keys.slice(0, 6)) await oeffne(key);
    await oeffne('1900-1'); // gibt es nicht
    expect(await zuletzt()).toEqual([keys[5], keys[4], keys[3], keys[2], keys[1]]);

    await oeffne(keys[2]);
    expect(await zuletzt()).toEqual([keys[2], keys[5], keys[4], keys[3], keys[1]]);

    await firstValueFrom(members.remove(keys[5]));
    expect(await zuletzt()).toEqual([keys[2], keys[4], keys[3], keys[1], keys[0]]);
  });

  it('vergibt die Nummer, die vorher angezeigt wurde, und keine Nummer zweimal', async () => {
    const vorschau = await firstValueFrom(members.nextNumber());
    const { member } = await firstValueFrom(members.create(neu(2026)));
    expect(memberKey(member)).toBe('2026-208642');
    expect(memberKey(vorschau)).toBe('2026-208642');
    expect(await firstValueFrom(members.count())).toBe(8743);

    await firstValueFrom(members.remove(memberKey(member)));
    expect(await firstValueFrom(members.count())).toBe(8742);
    expect((await firstValueFrom(members.nextNumber())).num).toBe(208643);
  });

  it('setzt die Beitragsmarke genau für das bezahlte Jahr', async () => {
    const heuer = await firstValueFrom(members.create(neu(2026)));
    expect(beitragsjahre(heuer.member)).toEqual([2026]);
    expect(markeFuer(heuer.member, 2026)).toBe('bezahlt');

    const voraus = await firstValueFrom(members.create(neu(2027)));
    expect(beitragsjahre(voraus.member)).toEqual([2026, 2027]);
    expect(markeFuer(voraus.member, 2026)).toBe('offen');
    expect(markeFuer(voraus.member, 2027)).toBe('bezahlt');
    expect(markeFuer(voraus.member, 2025)).toBe('vor-eintritt');
  });

  it('verliert keine Kontaktangabe', async () => {
    const { detail } = await firstValueFrom(members.create(neu(2026)));
    expect(detail.mobil).toBe('+43 660 1, +43 660 2');
    expect(detail.festnetz).toBe('01 234');
    expect(detail.adresse).toBe('Musterstraße 1/2/7, 1100 Wien');
  });

  it('zählt neue Beratungen und Zahlungen in der Übersicht mit', async () => {
    const stats = TestBed.inject(StatsService);
    const vorher = await firstValueFrom(stats.overview());
    expect(vorher.mitglieder).toBe(8742);
    expect(vorher.beratungen).toBe(2098);
    expect(vorher.beitraege).toBe(18940);

    await firstValueFrom(
      members.addBeratung('2019-200716', {
        topic: 'Mietrecht',
        art: 'Weiterverfolgung',
        berater: 'Nazlı Şenova',
        note: '',
        status: 'In Bearbeitung',
      }),
    );
    await firstValueFrom(
      members.addPayment('2019-200716', { jahr: 2020, datum: heute(), betrag: 20, art: 'Bar' }),
    );
    const nachher = await firstValueFrom(stats.overview());
    expect(nachher.beratungen).toBe(2099);
    expect(nachher.berater[2].values[4]).toBe(81);
    expect(nachher.arten[2].anzahl).toBe(252);
    expect(nachher.beitraege).toBe(18960);
    expect(nachher.zeitraeume[0].beitraege).toBe(100);
  });

  it('die Summen der Übersicht passen zusammen', async () => {
    const s = await firstValueFrom(TestBed.inject(StatsService).overview());
    const summe = (zeilen: { anzahl: number }[]) => zeilen.reduce((n, z) => n + z.anzahl, 0);
    expect(summe(s.arten)).toBe(s.beratungen);
    expect(summe(s.topicSummen)).toBe(s.beratungen);
    expect(summe(s.quellen)).toBe(s.mitglieder);
    expect(s.zeitraeume.at(-1)!.anmeldungen).toBe(s.mitglieder);
  });

  it('filtert Berichte nach Eintrittsdatum und Zahlungsdatum', async () => {
    const reports = TestBed.inject(ReportService);
    const akten = await firstValueFrom(reports.members('21.05.2019', '21.05.2019'));
    expect(akten.map((a) => a.member.num)).toEqual([200716]);

    const zahlungen = await firstValueFrom(reports.payments('01.02.2026', '28.02.2026'));
    expect(zahlungen.length).toBeGreaterThan(0);
    expect(zahlungen.every((z) => z.zahlung.datum.endsWith('.02.2026'))).toBe(true);
    expect(zahlungen.some((z) => z.member.num === 200716)).toBe(true);
  });
});

describe('Beispieldaten gehören zu keiner echten Person', () => {
  const store = () => {
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    return TestBed.inject(MockStore).start;
  };

  it('jede SVN passt zum Geburtsdatum, hat aber eine falsche Prüfziffer', () => {
    const gewichte = [3, 7, 9, 0, 5, 8, 4, 2, 1, 6];
    for (const { member } of store()) {
      expect(pruefeSvn(member.svn, member.geburt), member.svn).toBeNull();
      const ziffern = [...nurZiffern(member.svn)].map(Number);
      const pruefziffer = ziffern.reduce((summe, z, i) => summe + z * gewichte[i], 0) % 11;
      expect(ziffern[3], member.svn).not.toBe(pruefziffer);
    }
  });

  it('E-Mail und Telefon sind Platzhalter, keine Nummer kommt doppelt vor', () => {
    const akten = store();
    for (const { detail } of akten) {
      expect(detail.email).toMatch(/@example\.com$/);
      expect(detail.mobil).toMatch(/^\+43 660 000 /);
    }
    expect(new Set(akten.map((a) => a.member.svn)).size).toBe(akten.length);
    expect(new Set(akten.map((a) => a.member.num)).size).toBe(akten.length);
  });
});
