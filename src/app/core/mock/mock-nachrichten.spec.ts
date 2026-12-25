import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { Termin } from '../models';
import { VERWEIS } from '../nachrichten';
import { AuthService, MemberService, NachrichtenService, TerminService } from '../services';
import { BEISPIELNACHRICHTEN } from './beispielnachrichten';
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
  const verlauf = (id: string) => firstValueFrom(chat.nachrichten(id));

  it('Beispielnachrichten sind stimmig', () => {
    for (const u of BEISPIELNACHRICHTEN) {
      for (const n of u.nachrichten) {
        expect(u.personen, n.id).toContain(n.von);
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
      firstValueFrom(chat.beginnen(personen, name));
    expect((await beginne(['Nazlı Şenova'])).id).toBe('u1');
    const kerem = await beginne(['Kerem Öztepe']);
    expect(kerem).toMatchObject({ art: 'direkt', name: '', letzte: null });
    expect((await beginne(['Kerem Öztepe'])).id).toBe(kerem.id);
    const gruppe = await beginne(['Taner Kumsal', 'Selin Arıkol'], 'Pension');
    expect(gruppe).toMatchObject({ art: 'gruppe', name: 'Pension' });
    expect(gruppe.id).not.toBe('u4');
    expect(await liste()).toHaveLength(7);
  });
});
