import { TestBed } from '@angular/core/testing';
import { Subject, firstValueFrom } from 'rxjs';
import { provideMockServices } from '../core/mock/mock-services';
import { Nachricht } from '../core/models';
import { AuthService, NachrichtenService } from '../core/services';
import { NachrichtenStand } from './nachrichten-stand';

describe('NachrichtenStand', () => {
  const inhalt = { text: 'hallo', verweise: [] };
  let auth: AuthService;
  let stand: NachrichtenStand;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    auth = TestBed.inject(AuthService);
    await firstValueFrom(auth.login('defne.duru', 'demo1234'));
    stand = TestBed.inject(NachrichtenStand);
    TestBed.tick();
  });

  it('zählt Ungelesenes und lädt nach dem Senden neu', () => {
    expect(stand.ungelesen()).toBe(2);
    stand.senden('u5', inhalt).subscribe();
    expect(stand.unterhaltungen()?.[0].letzte?.text).toBe('hallo');
  });

  it('merkt sich Entwürfe, aber keine leeren', () => {
    stand.merkeEntwurf('u1', inhalt);
    stand.merkeEntwurf('u2', inhalt);
    expect(stand.entwuerfe().get('u1')).toEqual(inhalt);
    stand.merkeEntwurf('u1', null);
    stand.merkeEntwurf('u2', { text: '', verweise: [] });
    expect(stand.entwuerfe().size).toBe(0);
  });

  it('hebt auf, was nicht gesendet werden konnte, aber nicht nach dem Abmelden', async () => {
    const antwort = new Subject<Nachricht>();
    TestBed.inject(NachrichtenService).senden = () => antwort;
    stand.senden('u1', inhalt).subscribe();
    antwort.error(new Error('offline'));
    expect(stand.gescheitert()).toEqual([{ unterhaltung: 'u1', inhalt }]);

    const spaet = new Subject<Nachricht>();
    TestBed.inject(NachrichtenService).senden = () => spaet;
    stand.senden('u1', inhalt).subscribe();
    stand.merkeEntwurf('u1', inhalt);
    await firstValueFrom(auth.logout());
    TestBed.tick();
    spaet.error(new Error('abgemeldet'));
    expect(stand.gescheitert()).toEqual([]);
    expect(stand.entwuerfe().size).toBe(0);
    expect(stand.unterhaltungen()).toBeUndefined();
  });
});
