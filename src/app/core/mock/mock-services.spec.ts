import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { antragAusAkte } from '../antrag';
import {
  beitragFuer,
  beitragsjahre,
  jahrText,
  markeFuer,
  markeNachZahlung,
  offenerBetrag,
  zahlbareJahre,
} from '../beitraege';
import { sortierwert } from '../datum';
import { heute } from '../heute';
import { MemberAkte, NeuesMitglied, Payment, memberKey } from '../models';
import { AuthService, MemberService, ReportService, StatsService } from '../services';
import { nurZiffern, passtZumGeburtsdatum, pruefeSvn } from '../svn';
import { PERSONEN } from './beispielpersonen';
import { generateDetail } from './beispieldaten';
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
  dienstgeber: '',
  dienstgeberAdresse: '',
  dienstgeberTelefon: '',
  quelle: 'Internet',
  zahlung: { jahr: beitragsjahr, datum: heute(), betrag: 59, art: 'Bar' },
});

describe('Mock-Services', () => {
  let members: MemberService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    members = TestBed.inject(MemberService);
  });

  it('kennt den Beitrag erst ab 2026, vorher macht jede Zahlung das Jahr bezahlt', () => {
    expect([2025, 2026, 2027, 2028].map(beitragFuer)).toEqual([null, 59, 59, 59]);
    const zahlung: Payment = { jahr: 2025, datum: heute(), betrag: 5, art: 'Bar' };
    expect(markeNachZahlung([zahlung], 2025)).toBe('bezahlt');
    expect(offenerBetrag([zahlung], 2025)).toBeNull();
    expect(offenerBetrag([{ ...zahlung, jahr: 2026 }], 2026)).toBe(54);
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
      const mitZahlung = beitragsjahre(member).filter((jahr) =>
        ['bezahlt', 'teilweise'].includes(markeFuer(member, jahr)),
      );
      expect(detail.payments.map((p) => p.jahr).sort(), member.nachname).toEqual(mitZahlung);
      for (const jahr of mitZahlung) {
        expect(markeNachZahlung(detail.payments, jahr), `${member.num} ${jahr}`).toBe(
          markeFuer(member, jahr),
        );
      }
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

  it('vergibt keine Nummer zweimal, auch nicht nach dem Löschen', async () => {
    const { member } = await firstValueFrom(members.create(neu(2026)));
    expect(memberKey(member)).toBe('2026-208642');
    expect(await firstValueFrom(members.count())).toBe(8743);

    await firstValueFrom(members.remove(memberKey(member)));
    expect(await firstValueFrom(members.count())).toBe(8742);
    expect((await firstValueFrom(members.create(neu(2026)))).member.num).toBe(208643);
  });

  it('druckt auf den Antrag die erste Zahlung, auch wenn am selben Tag eine zweite kam', async () => {
    const { member } = await firstValueFrom(members.create(neu(2026)));
    const zweite: Payment = { jahr: 2028, datum: heute(), betrag: 25, art: 'Bankomatkarte' };
    const akte = await firstValueFrom(members.addPayment(memberKey(member), zweite));
    expect(antragAusAkte(akte).zahlung?.jahr).toBe(2026);
  });

  const zahle = async (key: string, jahr: number, betrag: number) => {
    const zahlung: Payment = { jahr, datum: heute(), betrag, art: 'Bar' };
    return (await firstValueFrom(members.addPayment(key, zahlung))).member;
  };
  // Pınar Günalp, im Juli 2026 eingetreten, noch nichts bezahlt.
  const JULI = '2026-208093';

  it('setzt die Beitragsmarke genau für das bezahlte Jahr', async () => {
    const vorher = (await firstValueFrom(members.get(JULI)))!.member;
    expect(vorher.seit).toMatch(/\.07\.2026$/);
    expect(beitragsjahre(vorher)).toEqual([2026]);
    expect(zahlbareJahre(vorher).map((jahr) => jahrText(vorher, jahr))).toEqual(['2026/2027']);
    // Vor dem Dezember gezahlt, lassen sich beide Jahre einzeln wählen.
    expect(zahlbareJahre(vorher, '30.11.2026')).toEqual([2026, 2027]);
    expect(jahrText(vorher, 2026, '30.11.2026')).toBe('2026');

    const voraus = await zahle(JULI, 2027, 59);
    expect(beitragsjahre(voraus)).toEqual([2026, 2027]);
    expect(markeFuer(voraus, 2026)).toBe('offen');
    expect(markeFuer(voraus, 2027)).toBe('bezahlt');
    expect(markeFuer(voraus, 2025)).toBe('vor-eintritt');
  });

  it('setzt ein Jahr erst auf bezahlt, wenn alle Teilzahlungen zusammen 59 € ergeben', async () => {
    await zahle(JULI, 2027, 59);
    const erste = await zahle(JULI, 2026, 20.1);
    expect(markeFuer(erste, 2026)).toBe('teilweise');
    expect(zahlbareJahre(erste)).toEqual([2026, 2028]);

    expect(markeFuer(await zahle(JULI, 2026, 20.2), 2026)).toBe('teilweise');
    const letzte = await zahle(JULI, 2026, 18.7);
    expect(markeFuer(letzte, 2026)).toBe('bezahlt');
    expect(zahlbareJahre(letzte)).toEqual([2028]);

    // Ein angezahltes Jahr im Voraus gibt noch kein weiteres frei.
    expect(zahlbareJahre(await zahle(JULI, 2028, 1))).toEqual([2028]);
  });

  it('zählt eine Zahlung im Dezember bei allen auch für das nächste Jahr', async () => {
    const bezahlt = await zahle(JULI, 2026, 59);
    expect(bezahlt.marks).toMatchObject({ 2026: 'bezahlt', 2027: 'bezahlt' });
    expect(zahlbareJahre(bezahlt)).toEqual([2028]);
    // Im Voraus gezahlt: Nur dieses eine Jahr.
    expect((await zahle(JULI, 2028, 59)).marks[2029]).toBeUndefined();
  });

  it('zählt nach einem Eintritt im Dezember einen Beitrag für beide Jahre', async () => {
    const { member } = await firstValueFrom(members.create({ ...neu(2026), zahlung: null }));
    const key = memberKey(member);
    expect(member.seit).toBe('10.12.2026');
    expect(zahlbareJahre(member)).toEqual([2026]);
    expect(jahrText(member, 2026)).toBe('2026/2027');

    const angezahlt = await zahle(key, 2026, 20);
    expect([2026, 2027].map((jahr) => markeFuer(angezahlt, jahr))).toEqual(['teilweise', 'offen']);
    expect(zahlbareJahre(angezahlt)).toEqual([2026]);

    const bezahlt = await zahle(key, 2026, 39);
    expect([2026, 2027].map((jahr) => markeFuer(bezahlt, jahr))).toEqual(['bezahlt', 'bezahlt']);
    expect(zahlbareJahre(bezahlt)).toEqual([2028]);

    const gleich = await firstValueFrom(members.create({ ...neu(2026), svn: '' }));
    expect(gleich.member.marks).toEqual({ 2026: 'bezahlt', 2027: 'bezahlt' });
  });

  it('teilt die Liste in Seiten zu 50 und liefert die letzte, wenn es die gewünschte nicht gibt', async () => {
    for (let i = 0; i < 30; i++) await firstValueFrom(members.create({ ...neu(2026), svn: '' }));
    const alle = { vorname: '', nachname: '', svn: '', nr: '' };
    const seite = (nummer: number) => firstValueFrom(members.list(alle, nummer));

    const erste = await seite(1);
    expect([erste.treffer.length, erste.anzahl, erste.seite]).toEqual([50, 55, 1]);
    const zweite = await seite(2);
    expect([zweite.treffer.length, zweite.seite]).toEqual([5, 2]);
    expect(zweite.treffer[0].num).toBeLessThan(erste.treffer[49].num);
    expect((await seite(9)).seite).toBe(2);

    const niemand = await firstValueFrom(members.list({ ...alle, nachname: 'xyz' }, 3));
    expect([niemand.anzahl, niemand.seite]).toEqual([0, 1]);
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
        beraterId: 'p3',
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
    expect(akten.map((a) => a.num)).toEqual([200716]);

    const zahlungen = await firstValueFrom(reports.payments('01.02.2026', '28.02.2026'));
    expect(zahlungen.length).toBeGreaterThan(0);
    expect(zahlungen.every((z) => z.zahlung.datum.endsWith('.02.2026'))).toBe(true);
    expect(zahlungen.some((z) => z.member.num === 200716)).toBe(true);
  });

  it('legt Notizen und Einträge der Sperrliste an, ändert und löscht sie', async () => {
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    for (const liste of ['notizen', 'sperrliste'] as const) {
      const eintraege = ({ detail }: MemberAkte) =>
        liste === 'notizen' ? detail.notes : detail.sperrliste;
      const vorher = eintraege((await firstValueFrom(members.get('2019-200716')))!).length;

      let akte = await firstValueFrom(members.addEintrag('2019-200716', liste, '  Eins\nZwei  '));
      const neu = eintraege(akte)[0];
      expect(neu).toMatchObject({ datum: heute(), autorId: 'p1', text: 'Eins\nZwei' });

      akte = await firstValueFrom(
        members.updateEintrag('2019-200716', liste, neu.id, neu.text, 'Drei'),
      );
      expect(eintraege(akte)[0]).toEqual({ ...neu, text: 'Drei' });

      akte = await firstValueFrom(members.removeEintrag('2019-200716', liste, neu.id));
      expect(eintraege(akte).length).toBe(vorher);
    }
  });

  it('lässt alle fremde Einträge ändern, die Sperrliste und Dokumente aber nicht löschen', async () => {
    const auth = TestBed.inject(AuthService);
    await firstValueFrom(auth.login('defne.duru', 'demo1234'));
    const key = '2019-200716';
    const akte = await firstValueFrom(members.addEintrag(key, 'sperrliste', 'Von Defne'));
    const { id } = akte.detail.sperrliste[0];
    vi.spyOn(auth, 'sitzung').mockReturnValue({ id: 'p9', name: 'X', rolle: '', rechte: [] });

    await firstValueFrom(members.updateEintrag(key, 'sperrliste', id, 'Von Defne', 'Anders'));
    await firstValueFrom(members.removeEintrag(key, 'notizen', 'n1'));
    await expect(firstValueFrom(members.removeEintrag(key, 'sperrliste', id))).rejects.toThrow();
    await expect(firstValueFrom(members.removeDokument(key, 'd1'))).rejects.toThrow();
    await expect(
      firstValueFrom(members.renameDokument(key, 'd1', 'Mitgliedsantrag_2019.pdf', 'a.pdf')),
    ).rejects.toThrow();
  });

  it('benennt ein Dokument nur mit gleicher Endung und vom gesehenen Stand aus um', async () => {
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    const key = '2019-200716';
    const alt = 'Vollmacht_Pension.pdf';
    const benenne = (vorher: string, neu: string) =>
      firstValueFrom(members.renameDokument(key, 'd2', vorher, neu));
    await expect(benenne(alt, 'Vollmacht.docx')).rejects.toThrow();
    await expect(benenne(alt, 'a/b.pdf')).rejects.toThrow();
    const akte = await benenne(alt, ' Vollmacht.PDF ');
    expect(akte.detail.docs.find((d) => d.id === 'd2')!.name).toBe('Vollmacht.PDF');
    await expect(benenne(alt, 'Anders.pdf')).rejects.toThrow();
  });

  it('ändert den Status einer Beratung und verwaltet ihre Anhänge', async () => {
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    const key = '2019-200716';
    const b2 = ({ detail }: MemberAkte) => detail.beratungen.find((b) => b.id === 'b2')!;
    let akte = await firstValueFrom(members.setBeratungStatus(key, 'b2', 'Abgeschlossen'));
    expect(b2(akte).status).toBe('Abgeschlossen');

    for (const name of ['eins.pdf', 'zwei.pdf']) {
      akte = await firstValueFrom(members.addAnhang(key, 'b2', new File(['x'], name)));
    }
    const [zwei, eins] = akte.detail.docs;
    expect([zwei.name, zwei.beratungId, eins.beratungId]).toEqual(['zwei.pdf', 'b2', 'b2']);
    expect(b2(akte).attachment).toBe(true);

    akte = await firstValueFrom(members.removeDokument(key, zwei.id));
    expect(b2(akte).attachment).toBe(true);
    akte = await firstValueFrom(members.removeDokument(key, eins.id));
    expect(b2(akte).attachment).toBe(false);
  });

  it('gibt jedem Beispiel eine eigene, feste id und eine bekannte Person', () => {
    const { start } = TestBed.inject(MockStore);
    const details = start.map((a) => a.detail);
    for (const liste of [
      details.flatMap((d) => d.notes),
      details.flatMap((d) => d.docs),
      details.flatMap((d) => d.beratungen),
    ]) {
      expect(new Set(liste.map((e) => e.id)).size).toBe(liste.length);
    }
    for (const notiz of details.flatMap((d) => d.notes)) {
      expect(notiz.autorId).toBe(PERSONEN.find((p) => p.name === notiz.autor)?.id);
    }
    // Beim Neuladen kommen dieselben ids heraus.
    expect(start.map((a) => generateDetail(a.member))).toEqual(details);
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
      expect(pruefeSvn(member.svn), member.svn).toBeNull();
      expect(passtZumGeburtsdatum(member.svn, member.geburt), member.svn).toBe(true);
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
