import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { liegtZwischen } from '../datum';
import { heute } from '../heute';
import { NeuerTermin } from '../models';
import { DienstplanService, LeistungService, MemberService, TerminService } from '../services';
import { OEFFNET, SCHLIESST, endeVon, istFrei, istOeffnungstag, ganzeWoche } from '../termine';
import { ANWESEND, LEISTUNGEN, SPERREN, TERMINE } from './beispieltermine';
import { provideMockServices } from './mock-services';

const neu: NeuerTermin = {
  datum: '17.12.2026',
  von: '09:00',
  dauer: 60,
  leistungId: 'l2',
  berater: 'Taner Kumsal',
  mitglied: '2019-200716',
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
      const plan = {
        anwesend: ANWESEND[t.datum] ?? null,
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
    expect(
      await firstValueFrom(termine.create({ ...neu, berater: 'Selin Arıkol' })),
    ).not.toBeNull();
    // Der eigene Termin steht beim Verschieben nicht im Weg.
    const verschoben = await firstValueFrom(termine.update(erster!.id, { ...neu, von: '09:30' }));
    expect(verschoben?.von).toBe('09:30');
  });

  it('gibt die Zeit nach dem Absagen frei und behält den Termin beim Mitglied', async () => {
    const termin = (await firstValueFrom(termine.create(neu)))!;
    await firstValueFrom(termine.absagen(termin.id));
    expect(await firstValueFrom(termine.list(neu.datum, neu.datum))).toEqual([]);
    const beimMitglied = await firstValueFrom(termine.vonMitglied('2019-200716'));
    expect(beimMitglied[0]).toMatchObject({ id: termin.id, status: 'Abgesagt' });
    expect(await firstValueFrom(termine.create(neu))).not.toBeNull();
  });

  it('löscht mit dem Mitglied auch seine Termine', async () => {
    await firstValueFrom(TestBed.inject(MemberService).remove('2019-200716'));
    const alle = await firstValueFrom(termine.list('01.01.2026', '31.12.2026'));
    expect(alle.length).toBeGreaterThan(0);
    expect(alle.some((t) => t.mitglied === '2019-200716')).toBe(false);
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
    const geaendert = await firstValueFrom(termine.update(termin.id, { ...neu, notiz: 'Neu' }));
    expect(geaendert?.notiz).toBe('Neu');
    await firstValueFrom(dienstplan.sperreLoeschen(id));

    await firstValueFrom(dienstplan.setzeAnwesend(neu.datum, ['Selin Arıkol']));
    expect(await firstValueFrom(termine.create({ ...neu, von: '11:00' }))).toBeNull();
    await firstValueFrom(dienstplan.setzeAnwesend(neu.datum, null));
    const [plan] = await firstValueFrom(dienstplan.list(neu.datum, neu.datum));
    expect(plan).toEqual({ datum: neu.datum, anwesend: null, sperren: [] });
  });

  it('legt Leistungen an und ändert sie', async () => {
    const service = TestBed.inject(LeistungService);
    const { id, ...werte } = await firstValueFrom(
      service.create({ ...LEISTUNGEN[0], name: 'Test' }),
    );
    await firstValueFrom(service.update(id, { ...werte, aktiv: false }));
    const alle = await firstValueFrom(service.list());
    expect(alle).toHaveLength(LEISTUNGEN.length + 1);
    expect(alle.at(-1)).toMatchObject({ id, name: 'Test', aktiv: false });
  });
});
