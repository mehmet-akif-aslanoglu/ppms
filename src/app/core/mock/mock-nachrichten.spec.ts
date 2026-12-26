import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { Gruppe, Termin } from '../models';
import { VERWEIS } from '../nachrichten';
import {
  AuthService,
  MemberService,
  NachrichtenService,
  Sitzung,
  TerminService,
} from '../services';
import { BEISPIELNACHRICHTEN } from './beispielnachrichten';
import { personId } from './beispielpersonen';
import { provideMockServices } from './mock-services';

describe('Mock-Nachrichten', () => {
  let chat: NachrichtenService;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    chat = TestBed.inject(NachrichtenService);
  });

  const liste = () => firstValueFrom(chat.unterhaltungen());
  const verlauf = async (id: string) =>
    (await firstValueFrom(chat.nachrichten(id, 100))).nachrichten;

  it('Beispielnachrichten sind stimmig', () => {
    for (const u of BEISPIELNACHRICHTEN) {
      for (const n of u.nachrichten) {
        expect(u.personenIds, n.id).toContain(n.vonId);
        expect(n.text.split(VERWEIS).length - 1, n.id).toBe(n.verweise.length);
      }
    }
  });

  it('zählt Ungelesenes und merkt sich, was gelesen ist', async () => {
    expect((await liste()).map((u) => u.ungelesen)).toEqual([1, 1, 0, 0, 0]);
    const letzte = (await verlauf('u1')).at(-1)!;
    await firstValueFrom(chat.gelesen('u1', letzte.id));
    expect((await liste()).map((u) => u.ungelesen)).toEqual([0, 1, 0, 0, 0]);
  });

  it('zeigt nichts, was älter als ein Jahr ist', async () => {
    const alle = BEISPIELNACHRICHTEN.find((u) => u.art === 'alle')!;
    expect(alle.nachrichten).toHaveLength(4);
    expect((await verlauf(alle.id)).map((n) => n.id)).toEqual(
      alle.nachrichten.slice(1).map((n) => n.id),
    );
  });

  it('stellt die Unterhaltung nach dem Senden nach oben, ohne sie als ungelesen zu zählen', async () => {
    const verweise = [{ art: 'mitglied' as const, id: '2019-200716' }];
    const neu = await firstValueFrom(chat.senden('u5', { text: `${VERWEIS} war da`, verweise }));
    expect(neu.verweise).toEqual([{ art: 'mitglied', id: '2019-200716', name: 'Erdal Kırsoy' }]);
    const [erste] = await liste();
    expect(erste).toMatchObject({ id: 'u5', ungelesen: 0, letzte: { id: neu.id } });
  });

  it('zeigt geänderte Termine sofort und gelöschte Mitglieder nicht mehr', async () => {
    const termin = async () => (await verlauf('u3'))[2].verweise[0];
    await firstValueFrom(TestBed.inject(TerminService).absagen({ id: 't29' } as Termin));
    expect(await termin()).toMatchObject({ termin: { status: 'Abgesagt' } });
    await firstValueFrom(TestBed.inject(MemberService).remove('2019-200716'));
    expect(await termin()).toMatchObject({ id: 't29', termin: null });
    expect((await verlauf('u3'))[0].verweise[0]).toMatchObject({ name: null });
  });

  it('beginnt mit einer Person keine zweite Unterhaltung, Gruppen sind immer neu', async () => {
    const beginne = (personen: string[], name = '') =>
      firstValueFrom(chat.beginnen(personen.map(personId), name));
    expect((await beginne(['Nazlı Şenova'])).id).toBe('u1');
    const kerem = await beginne(['Kerem Öztepe']);
    expect(kerem).toMatchObject({ art: 'direkt', name: '', angelegtVonId: '', letzte: null });
    expect((await beginne(['Kerem Öztepe'])).id).toBe(kerem.id);
    const gruppe = await beginne(['Taner Kumsal', 'Selin Arıkol'], 'Pension');
    expect(gruppe).toMatchObject({ art: 'gruppe', name: 'Pension', angelegtVonId: 'p1' });
    expect(gruppe.id).not.toBe('u4');
    expect(await liste()).toHaveLength(7);
    await expect(beginne(['Taner Kumsal', 'Selin Arıkol'])).rejects.toThrow();
    await expect(beginne(['Defne Duru'])).rejects.toThrow();
  });

  it('gibt nur die neuesten und sagt, ob es ältere gibt', async () => {
    const teil = await firstValueFrom(chat.nachrichten('u3', 2));
    expect(teil.nachrichten.map((n) => n.id)).toEqual(['u3-3', 'u3-4']);
    expect(teil.mehr).toBe(true);
    expect((await firstValueFrom(chat.nachrichten('u3', 4))).mehr).toBe(false);
  });

  it('löscht nur eigene Nachrichten, ohne dass Gelesenes wieder neu wird', async () => {
    await expect(firstValueFrom(chat.loeschen('u3', 'u3-1'))).rejects.toThrow();
    await firstValueFrom(chat.loeschen('u3', 'u3-4'));
    expect((await verlauf('u3')).map((n) => n.id)).toEqual(['u3-1', 'u3-2', 'u3-3']);
    expect((await liste()).find((u) => u.id === 'u3')).toMatchObject({
      ungelesen: 0,
      letzte: { id: 'u3-3' },
    });
  });

  it('ändert Name und Personen einer Gruppe, aber nichts an „Alle“ und Direktnachrichten', async () => {
    const [taner, kerem, selin] = ['Taner Kumsal', 'Kerem Öztepe', 'Selin Arıkol'].map(personId);
    const vorher = { name: 'Pension', personenIds: [taner, selin] };
    const aendere = (neu: Partial<Gruppe>, id = 'u4', alt = vorher) =>
      firstValueFrom(chat.gruppeAendern(id, alt, { ...alt, ...neu }));

    const neu = await aendere({ name: ' Rente ', personenIds: [kerem, taner] });
    expect(neu.name).toBe('Rente');
    expect(neu.personen.map((p) => p.name)).toEqual(['Defne Duru', 'Kerem Öztepe', 'Taner Kumsal']);
    // Noch einmal dasselbe ist kein Fehler, etwas anderes auf dem alten Stand schon.
    await aendere({ name: 'Rente', personenIds: [taner, kerem] });
    await expect(aendere({ name: 'Anders' })).rejects.toThrow();
    await expect(aendere({ personenIds: [] })).rejects.toThrow();
    await expect(aendere({}, 'u2')).rejects.toThrow();
    await expect(aendere({}, 'u3')).rejects.toThrow();
  });
});

describe('Mock-Nachrichten mit mehreren Personen', () => {
  const sitzung = signal<Sitzung | null>(null);
  const als = (name: string, rechte: string[] = []) =>
    sitzung.set({ id: personId(name), name, rolle: '', rechte });
  let chat: NachrichtenService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideMockServices(), { provide: AuthService, useValue: { sitzung } }],
    });
    chat = TestBed.inject(NachrichtenService);
  });

  const texte = async (id: string) =>
    (await firstValueFrom(chat.nachrichten(id, 100))).nachrichten.map((n) => n.id);
  const pension = async () =>
    (await firstValueFrom(chat.unterhaltungen())).find((u) => u.id === 'u4')!;
  const aendere = (vorher: string[], neu: string[]) =>
    firstValueFrom(
      chat.gruppeAendern(
        'u4',
        { name: 'Pension', personenIds: vorher.map(personId) },
        { name: 'Pension', personenIds: neu.map(personId) },
      ),
    );

  it('zeigt neu Aufgenommenen nichts Altes, die anderen behalten den Verlauf', async () => {
    als('Defne Duru');
    await aendere(['Taner Kumsal', 'Selin Arıkol'], ['Taner Kumsal', 'Kerem Öztepe']);
    expect(await texte('u4')).toHaveLength(3);
    await firstValueFrom(chat.senden('u4', { text: 'neu', verweise: [] }));

    als('Kerem Öztepe');
    expect(await texte('u4')).toHaveLength(1);
    expect(await pension()).toMatchObject({ ungelesen: 1, letzte: { text: 'neu' } });
    await expect(firstValueFrom(chat.loeschen('u4', 'u4-1'))).rejects.toThrow();

    als('Selin Arıkol');
    expect(await pension()).toBeUndefined();
  });

  it('lässt eine Gruppe nur ändern, wer sie angelegt hat oder Fremdes löschen darf', async () => {
    als('Taner Kumsal');
    const andere = ['Defne Duru', 'Selin Arıkol'];
    await expect(aendere(andere, ['Defne Duru'])).rejects.toThrow();
    als('Taner Kumsal', ['fremdes_loeschen']);
    // Wer die Gruppe angelegt hat, bleibt darin.
    await expect(aendere(andere, ['Selin Arıkol'])).rejects.toThrow();
    await aendere(andere, ['Defne Duru']);
    expect((await pension()).personen.map((p) => p.name)).toEqual(['Defne Duru', 'Taner Kumsal']);
  });
});
