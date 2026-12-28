import { TestBed } from '@angular/core/testing';
import { DialogRef } from '@angular/cdk/dialog';
import { Router } from '@angular/router';
import { Subject, firstValueFrom } from 'rxjs';
import { initialMembers } from '../core/mock/beispieldaten';
import { provideMockServices } from '../core/mock/mock-services';
import { Member, memberKey } from '../core/models';
import { MemberService } from '../core/services';
import { geburtsdatumWieSvn } from '../core/suche';
import { SucheDialog } from './suche-dialog';

describe('SucheDialog', () => {
  const [zuletzt, gesucht] = initialMembers;

  /** Die Antworten kommen wie von einem Server erst später. */
  async function oeffne() {
    const antwort = { zuletzt: new Subject<Member[]>(), suche: new Subject<Member[]>() };
    const navigate = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: DialogRef, useValue: { close: vi.fn() } },
        { provide: Router, useValue: { navigate } },
        {
          provide: MemberService,
          useValue: { zuletztGeoeffnet: () => antwort.zuletzt, search: () => antwort.suche },
        },
      ],
    });
    const fixture = TestBed.createComponent(SucheDialog);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const feld = seite.querySelector('input')!;
    return {
      antwort,
      navigate,
      seite,
      fertig: () => fixture.whenStable(),
      tippe: (text: string) => {
        feld.value = text;
        feld.dispatchEvent(new Event('input'));
      },
      enter: () => feld.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })),
    };
  }

  it('öffnet mit Enter nie einen Treffer der vorigen Eingabe, sondern wartet', async () => {
    const { antwort, navigate, seite, fertig, tippe, enter } = await oeffne();
    antwort.zuletzt.next([zuletzt]);
    await fertig();
    expect(seite.querySelectorAll('li')).toHaveLength(1);

    tippe(memberKey(gesucht));
    enter();
    await fertig();
    enter();
    expect(navigate).not.toHaveBeenCalled();

    antwort.suche.next([gesucht]);
    await fertig();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/mitglieder', memberKey(gesucht)]);
  });

  it('öffnet nach einem frühen Enter nichts, wenn es mehrere sind oder weitergetippt wurde', async () => {
    const { antwort, navigate, fertig, tippe, enter } = await oeffne();
    tippe('kir');
    await fertig();
    enter();
    antwort.suche.next([zuletzt, gesucht]);
    await fertig();
    expect(navigate).not.toHaveBeenCalled();

    tippe('kird');
    await fertig();
    enter();
    tippe('kirda');
    await fertig();
    antwort.suche.next([gesucht]);
    await fertig();
    expect(navigate).not.toHaveBeenCalled();
    enter();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/mitglieder', memberKey(gesucht)]);
  });

  it('findet mit dem ganzen Geburtsdatum dasselbe wie mit dem kurzen', async () => {
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    const members = TestBed.inject(MemberService);
    const suche = (text: string) => firstValueFrom(members.search(geburtsdatumWieSvn(text)));
    const kurz = await suche('23.05.74');
    expect(kurz.length).toBeGreaterThan(0);
    for (const text of ['23.05.1974', '23/5/1974', '23-05-1974', `${kurz[0].nachname} 23.05.1974`])
      expect(await suche(text), text).toEqual(kurz);
    expect(geburtsdatumWieSvn('2019/200716')).toBe('2019/200716');
  });

  it('sagt bei 8 Treffern, dass es mehr geben kann', async () => {
    const { antwort, seite, fertig, tippe } = await oeffne();
    tippe('a');
    await fertig();
    antwort.suche.next(initialMembers.slice(0, 7));
    await fertig();
    expect(seite.textContent).not.toContain('Nur die ersten 8');
    antwort.suche.next(initialMembers.slice(0, 8));
    await fertig();
    expect(seite.textContent).toContain('Nur die ersten 8');
  });

  it('sagt „Keine Treffer“ erst, wenn die Antwort da ist', async () => {
    const { antwort, navigate, seite, fertig, tippe } = await oeffne();
    expect(seite.textContent).not.toContain('Keine Treffer');

    tippe('Niemand');
    await fertig();
    antwort.suche.next([]);
    await fertig();
    expect(seite.textContent).toContain('Keine Treffer');
    [...seite.querySelectorAll('button')].at(-1)!.click();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/mitglieder/neu']);
  });
});
