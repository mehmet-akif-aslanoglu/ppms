import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { EMPTY, Observable, Subject, of } from 'rxjs';
import { initialMembers } from '../core/mock/beispieldaten';
import { Member } from '../core/models';
import { MemberService } from '../core/services';
import { MitgliedSuche } from './mitglied-suche';

describe('MitgliedSuche', () => {
  let search: (text: string) => Observable<Member[]>;

  async function zeige(eingaben: Record<string, unknown> = {}) {
    TestBed.configureTestingModule({
      providers: [{ provide: MemberService, useValue: { search: (t: string) => search(t) } }],
    });
    const control = new FormControl('', { nonNullable: true });
    const fixture = TestBed.createComponent(MitgliedSuche);
    fixture.componentRef.setInput('label', 'Name');
    fixture.componentRef.setInput('control', control);
    for (const [name, wert] of Object.entries(eingaben)) fixture.componentRef.setInput(name, wert);
    await fixture.whenStable();
    const gewaehlt = vi.fn();
    fixture.componentInstance.gewaehlt.subscribe(gewaehlt);
    const seite: HTMLElement = fixture.nativeElement;
    const feld = seite.querySelector('input')!;
    const oben = vi.fn();
    const eltern = document.createElement('div');
    eltern.append(seite);
    eltern.addEventListener('keydown', oben);
    return {
      control,
      gewaehlt,
      seite,
      feld,
      /** Was der Dialog darunter von den Tasten mitbekommt. */
      oben,
      fertig: () => fixture.whenStable(),
      treffer: () => seite.querySelectorAll('[role=option]').length,
      markiert: () => feld.getAttribute('aria-activedescendant'),
      tippe: async (text: string) => {
        feld.value = text;
        feld.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
      },
      /** Liefert, ob der Browser danach noch etwas tut, z. B. das Formular abschickt. */
      taste: async (key: string) => {
        const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        feld.dispatchEvent(e);
        await fixture.whenStable();
        return !e.defaultPrevented;
      },
    };
  }

  beforeEach(() => (search = () => of(initialMembers.slice(0, 3))));

  it('wählt mit Enter niemanden, solange nichts markiert ist, und schickt nichts ab', async () => {
    const s = await zeige();
    expect(await s.taste('Enter')).toBe(true);
    await s.tippe('ki');
    expect(s.treffer()).toBe(3);
    expect(s.markiert()).toBeNull();
    expect(await s.taste('Enter')).toBe(false);
    expect(s.gewaehlt).not.toHaveBeenCalled();

    search = () => of([]);
    await s.tippe('kix');
    expect(await s.taste('Enter')).toBe(false);
    search = () => new Subject();
    await s.tippe('kixy');
    expect(await s.taste('Enter')).toBe(false);
  });

  it('wählt mit Pfeil und Enter', async () => {
    const s = await zeige();
    await s.tippe('ki');
    await s.taste('ArrowDown');
    await s.taste('ArrowDown');
    const markiert = s.seite.querySelector('[aria-selected=true]')!;
    expect(markiert.id).toBe(s.markiert());
    await s.taste('ArrowUp');
    await s.taste('ArrowUp');
    await s.taste('Enter');
    expect(s.gewaehlt).toHaveBeenCalledExactlyOnceWith(initialMembers[2]);
    expect(s.treffer()).toBe(0);
  });

  it('wählt keinen Treffer der vorigen Eingabe', async () => {
    const s = await zeige();
    await s.tippe('ki');
    const antwort = new Subject<Member[]>();
    search = () => antwort;
    await s.tippe('kir');
    await s.taste('ArrowDown');
    await s.taste('Enter');
    antwort.next([initialMembers[4]]);
    await s.fertig();
    expect(s.markiert()).toBeNull();
    expect(s.gewaehlt).not.toHaveBeenCalled();
  });

  it('schließt mit Esc zuerst nur die Liste', async () => {
    const s = await zeige();
    await s.tippe('ki');
    expect(s.feld.getAttribute('aria-expanded')).toBe('true');
    await s.taste('Escape');
    expect(s.treffer()).toBe(0);
    expect(s.feld.getAttribute('aria-expanded')).toBe('false');
    expect(s.oben).not.toHaveBeenCalled();
    await s.taste('Escape');
    expect(s.oben).toHaveBeenCalledOnce();
    await s.tippe('kir');
    expect(s.treffer()).toBe(3);
  });

  it('sagt erst nach der Antwort, dass niemand gefunden wurde, und nicht bei einem Ausfall', async () => {
    const s = await zeige({ hinweis: 'Aus der Liste wählen', hinweisNiemand: 'Niemand gefunden' });
    const status = () => s.seite.querySelector('[role=status]')!.textContent.trim();
    expect(s.seite.textContent).toContain('Aus der Liste wählen');
    const antwort = new Subject<Member[]>();
    search = () => antwort;
    await s.tippe('xy');
    expect(status()).toBe('');
    antwort.next([]);
    await s.fertig();
    expect(status()).toBe('Niemand gefunden');
    expect(s.seite.textContent).not.toContain('Aus der Liste wählen');

    search = () => EMPTY;
    await s.tippe('xyz');
    expect(status()).toBe('');
  });

  it('zeigt höchstens so viele wie gewünscht und sagt, dass es mehr gibt', async () => {
    const s = await zeige({ anzahl: 2 });
    await s.tippe('ki');
    expect(s.treffer()).toBe(2);
    expect(s.seite.textContent).toContain('Weitertippen');
    search = () => of(initialMembers.slice(0, 2));
    await s.tippe('kir');
    expect(s.seite.textContent).not.toContain('Weitertippen');
  });
});
