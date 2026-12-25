import { TestBed } from '@angular/core/testing';
import { DialogRef } from '@angular/cdk/dialog';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { initialMembers } from '../core/mock/beispieldaten';
import { Member, memberKey } from '../core/models';
import { MemberService } from '../core/services';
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

  it('öffnet mit Enter nie einen Treffer der vorigen Eingabe', async () => {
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
    enter();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/mitglieder', memberKey(gesucht)]);
  });

  it('sagt „Keine Treffer“ erst, wenn die Antwort da ist', async () => {
    const { antwort, seite, fertig, tippe } = await oeffne();
    expect(seite.textContent).not.toContain('Keine Treffer');

    tippe('Niemand');
    await fertig();
    antwort.suche.next([]);
    await fertig();
    expect(seite.textContent).toContain('Keine Treffer');
  });
});
