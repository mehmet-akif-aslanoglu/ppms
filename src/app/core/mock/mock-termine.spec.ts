import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { liegtZwischen } from '../datum';
import { heute } from '../heute';
import { NeuerTermin, Termin } from '../models';
import { MeldungService } from '../../shared/meldung';
import { DienstplanService, LeistungService, MemberService, TerminService } from '../services';
import { OEFFNET, SCHLIESST, endeVon, istFrei, istOeffnungstag, ganzeWoche } from '../termine';
import { DIENSTE, LEISTUNGEN, SPERREN, TERMINE } from './beispieltermine';
import { provideMockServices } from './mock-services';
import { MockStore } from './mock-store';
import { PERSONEN } from './beispielpersonen';

const neu: NeuerTermin = {
  datum: '17.12.2026',
  von: '09:00',
  dauer: 60,
  leistungId: 'l2',
  beraterId: 'p2',
  mitgliedNr: '2019-200716',
  name: 'Erdal Kırsoy',
  telefon: '',
  notiz: '',
};

describe('Mock-Termine', () => {
  let termine: TerminService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    termine = TestBed.inject(TerminService);
  });

  it('Beispieltermine sind stimmig: 8 bis 17 Uhr, für alle ist jemand frei', () => {
    for (const t of TERMINE) {
      expect(OEFFNET <= t.von, t.id).toBe(true);
      expect(endeVon(t) <= SCHLIESST, t.id).toBe(true);
      const andere = TERMINE.filter(
        (a) => a !== t && a.datum === t.datum && a.status === 'Geplant',
      );
      const dienst = DIENSTE[t.datum];
      const plan = {
        anwesend: PERSONEN.filter((p) => dienst?.anwesend.includes(p.id) ?? true),
        rezeptionId: dienst?.rezeptionId ?? '',
        sperren: SPERREN.filter((s) => liegtZwischen(t.datum, s.von, s.bis)),
      };
      expect(istFrei(t, andere, plan), t.id).toBe(true);
    }
  });

  it('zeigt mit den Beispieldaten beides: diese Woche ohne, die nächste mit Montag', () => {
    const geschlossen = TERMINE.filter((t) => !istOeffnungstag(t.datum)).map((t) => t.datum);
    expect(geschlossen).toEqual(['14.12.2026']);
    expect(ganzeWoche(heute())).not.toContain('14.12.2026');
  });

  it('nimmt auch an Montag und Sonntag Termine an', async () => {
    for (const datum of ['20.12.2026', '21.12.2026']) {
      const termin = await firstValueFrom(termine.create({ ...neu, datum }));
      expect(termin?.datum).toBe(datum);
    }
  });

  it('verhindert Doppelbuchungen bei derselben Person', async () => {
    const erster = await firstValueFrom(termine.create(neu));
    expect(erster).not.toBeNull();
    expect(await firstValueFrom(termine.create({ ...neu, von: '09:30' }))).toBeNull();
    expect(await firstValueFrom(termine.create({ ...neu, beraterId: 'p5' }))).not.toBeNull();
    // Der eigene Termin steht beim Verschieben nicht im Weg.
    const verschoben = await firstValueFrom(termine.update(erster!, { ...neu, von: '09:30' }));
    expect(verschoben?.von).toBe('09:30');
  });

  it('gibt die Zeit nach dem Absagen frei und behält den Termin beim Mitglied', async () => {
    const termin = (await firstValueFrom(termine.create(neu)))!;
    await firstValueFrom(termine.absagen(termin));
    expect(await firstValueFrom(termine.list(neu.datum, neu.datum))).toEqual([]);
    const beimMitglied = await firstValueFrom(termine.vonMitglied('2019-200716'));
    expect(beimMitglied[0]).toMatchObject({ id: termin.id, status: 'Abgesagt' });
    expect(await firstValueFrom(termine.create(neu))).not.toBeNull();
  });

  it('löscht mit dem Mitglied auch seine Termine', async () => {
    await firstValueFrom(TestBed.inject(MemberService).remove('2019-200716'));
    const alle = await firstValueFrom(termine.list('01.01.2026', '31.12.2026'));
    expect(alle.length).toBeGreaterThan(0);
    expect(alle.some((t) => t.mitgliedNr === '2019-200716')).toBe(false);
  });

  it('beachtet den Dienstplan, behält aber die Zeit bestehender Termine', async () => {
    const dienstplan = TestBed.inject(DienstplanService);
    const termin = (await firstValueFrom(termine.create(neu)))!;
    const { id } = await firstValueFrom(
      dienstplan.sperreAnlegen({
        von: '16.12.2026',
        bis: '18.12.2026',
        zeit: null,
        grund: 'Betriebsurlaub',
        notiz: '',
      }),
    );
    expect(await firstValueFrom(termine.create({ ...neu, von: '11:00' }))).toBeNull();
    const geaendert = await firstValueFrom(termine.update(termin, { ...neu, notiz: 'Neu' }));
    expect(geaendert?.notiz).toBe('Neu');
    await firstValueFrom(dienstplan.sperreLoeschen(id));

    await firstValueFrom(
      dienstplan.setzeDienst(neu.datum, null, { anwesend: ['p5'], rezeptionId: '' }),
    );
    expect(await firstValueFrom(termine.create({ ...neu, von: '11:00' }))).toBeNull();
    await firstValueFrom(dienstplan.setzeDienst(neu.datum, null, null));
    const [plan] = await firstValueFrom(dienstplan.list(neu.datum, neu.datum));
    expect(plan).toEqual({
      datum: neu.datum,
      eingetragen: false,
      anwesend: PERSONEN.map(({ id, name }) => ({ id, name })),
      rezeptionId: '',
      sperren: [],
    });
  });

  const inaktiv = (id: string) =>
    TestBed.inject(MockStore).personen.update((alle) =>
      alle.map((p) => (p.id === id ? { ...p, aktiv: false } : p)),
    );

  it('zeigt Inaktive an vergangenen Tagen, ab heute nicht mehr, ihr Name bleibt', async () => {
    inaktiv('p5');
    const dienstplan = TestBed.inject(DienstplanService);
    const [gestern, heutig] = await firstValueFrom(dienstplan.list('09.12.2026', '10.12.2026'));
    expect(gestern.anwesend.map((p) => p.id)).toContain('p5');
    expect(heutig.anwesend.map((p) => p.id)).not.toContain('p5');
    const berater = await firstValueFrom(TestBed.inject(MemberService).berater());
    expect(berater.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);

    inaktiv('p2');
    const [termin] = await firstValueFrom(termine.list('03.12.2026', '03.12.2026'));
    expect([termin.beraterId, termin.berater]).toEqual(['p2', 'Taner Kumsal']);
  });

  it('setzt beim Mitglied den heutigen Namen und kein Telefon', async () => {
    const termin = await firstValueFrom(
      termine.create({ ...neu, name: 'Falsch', telefon: '+43 660 000' }),
    );
    expect([termin?.name, termin?.telefon, termin?.berater]).toEqual([
      'Erdal Kırsoy',
      '',
      'Taner Kumsal',
    ]);
  });

  it('ändert einen abgesagten Termin nicht und keine vergangenen Tage im Dienstplan', async () => {
    const meldung = TestBed.inject(MeldungService);
    const termin = (await firstValueFrom(termine.create(neu)))!;
    await firstValueFrom(termine.absagen(termin));
    expect(await firstValueFrom(termine.update(termin, neu), { defaultValue: 'nichts' })).toBe(
      'nichts',
    );
    expect(meldung.meldung()?.text).toContain('inzwischen geändert');

    const dienstplan = TestBed.inject(DienstplanService);
    expect(await firstValueFrom(dienstplan.setzeDienst('09.12.2026', null, null))).toBe(false);
    const [plan] = await firstValueFrom(dienstplan.list('09.12.2026', '09.12.2026'));
    expect(plan.eingetragen).toBe(true);
  });

  it('legt Leistungen an und ändert sie', async () => {
    const service = TestBed.inject(LeistungService);
    const neue = await firstValueFrom(service.create({ ...LEISTUNGEN[0], name: 'Test' }));
    const { id, ...werte } = neue;
    await firstValueFrom(service.update(neue, { ...werte, aktiv: false }));
    const alle = await firstValueFrom(service.list());
    expect(alle).toHaveLength(LEISTUNGEN.length + 1);
    expect(alle.at(-1)).toMatchObject({ id, name: 'Test', aktiv: false });
  });

  it('trägt die Anwesenheit erst ab dem Beginn ein und nie bei abgesagten', async () => {
    const [vorbei, spaeter, abgesagt] = ['t10', 't17', 't18'].map((id) =>
      TERMINE.find((t) => t.id === id)!,
    );
    const trage = (t: Termin, wert: Termin['anwesenheit']) =>
      firstValueFrom(termine.setAnwesenheit(t, wert));
    expect((await trage(vorbei, 'Nicht erschienen'))?.anwesenheit).toBe('Nicht erschienen');
    expect((await trage(vorbei, ''))?.anwesenheit).toBe('');
    expect(await trage(spaeter, 'Erschienen')).toBeNull();
    expect(await trage(abgesagt, 'Erschienen')).toBeNull();

    await trage(vorbei, 'Erschienen');
    expect((await firstValueFrom(termine.update(vorbei, neu)))?.anwesenheit).toBe('');
  });
});
