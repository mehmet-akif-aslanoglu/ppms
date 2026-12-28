import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { Termin } from '../models';
import { VERWEIS } from '../nachrichten';
import { AuthService, MemberService, NachrichtenService, TerminService } from '../services';
import { BEISPIELNACHRICHTEN } from './beispielnachrichten';
import { MockStore } from './mock-store';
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
        expect(u.personen, n.id).toContain(n.vonId);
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
    expect(await termin()).toMatchObject({ id: '', termin: null });
    expect((await verlauf('u3'))[0].verweise[0]).toMatchObject({ name: null });
  });

  it('beginnt mit einer Person keine zweite Unterhaltung, Gruppen sind immer neu', async () => {
    const beginne = (personen: string[], name = '') =>
      firstValueFrom(chat.beginnen(personen, name));
    expect((await beginne(['p3'])).id).toBe('u1');
    const kerem = await beginne(['p4']);
    expect(kerem).toMatchObject({ art: 'direkt', name: '', letzte: null, darfAendern: false });
    expect((await beginne(['p4'])).id).toBe(kerem.id);
    const gruppe = await beginne(['p2', 'p5'], 'Pension');
    expect(gruppe).toMatchObject({ art: 'gruppe', name: 'Pension', darfAendern: true });
    expect(gruppe.id).not.toBe('u4');
    expect(await liste()).toHaveLength(7);
  });

  it('liefert die neuesten und sagt, ob es noch ältere gibt', async () => {
    const zwei = await firstValueFrom(chat.nachrichten('u3', 2));
    expect(zwei.nachrichten.map((n) => n.id)).toEqual(['u3-3', 'u3-4']);
    expect(zwei.weitere).toBe(true);
    expect((await firstValueFrom(chat.nachrichten('u3', 4))).weitere).toBe(false);
  });

  it('löscht nur eigene, und Gelesenes bleibt gelesen', async () => {
    await firstValueFrom(chat.loeschen('u3-3')); // von Taner
    expect(await verlauf('u3')).toHaveLength(4);
    await firstValueFrom(chat.loeschen('u3-4')); // die eigene, bis dorthin war gelesen
    expect(await verlauf('u3')).toHaveLength(3);
    expect((await liste()).find((u) => u.id === 'u3')!.ungelesen).toBe(0);
  });

  it('ändert Name und Personen einer Gruppe', async () => {
    const vorher = { name: 'Pension', personen: ['p1', 'p2', 'p5'] };
    const neu = { name: 'Renten', personen: ['p1', 'p3'] };
    const gruppe = await firstValueFrom(chat.aendern('u4', vorher, neu));
    expect(gruppe.name).toBe('Renten');
    expect(gruppe.personen.map((p) => p.name)).toEqual(['Defne Duru', 'Nazlı Şenova']);
  });

  it('lässt in einer fremden Gruppe nur hinzufügen, nicht umbenennen oder entfernen', async () => {
    TestBed.inject(MockStore).unterhaltungen.update((alle) =>
      alle.map((u) => (u.id === 'u4' ? { ...u, angelegtVonId: 'p2' } : u)),
    );
    const vorher = { name: 'Pension', personen: ['p1', 'p2', 'p5'] };
    const aendere = (name: string, personen: string[]) =>
      firstValueFrom(chat.aendern('u4', vorher, { name, personen }));
    await expect(aendere('Renten', vorher.personen)).rejects.toThrow();
    await expect(aendere('Pension', ['p1', 'p2', 'p3'])).rejects.toThrow();
    const gruppe = await aendere('Pension', [...vorher.personen, 'p3']);
    expect(gruppe.personen).toHaveLength(4);
    expect(gruppe.darfAendern).toBe(false);
  });

  it('hält zwei Personen mit gleichem Namen auseinander', async () => {
    TestBed.inject(MockStore).personen.update((alle) =>
      alle.map((p) => (p.id === 'p2' ? { ...p, name: 'Defne Duru' } : p)),
    );
    const u3 = (await liste()).find((u) => u.id === 'u3')!;
    expect(u3.personen.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect((await verlauf('u3')).map((n) => n.vonId)).toEqual(['p2', 'p1', 'p2', 'p1']);
    expect((await liste()).find((u) => u.id === 'u1')!.ungelesen).toBe(1);
  });
});
