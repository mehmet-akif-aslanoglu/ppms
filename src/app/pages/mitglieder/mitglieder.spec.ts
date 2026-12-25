import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, of } from 'rxjs';
import { initialMembers } from '../../core/mock/beispieldaten';
import { provideMockServices } from '../../core/mock/mock-services';
import { memberKey, memberNr } from '../../core/models';
import { AuthService, MemberService, Sitzung } from '../../core/services';
import { MemberFilter } from '../../core/suche';
import { LetzterFilter, Mitglieder, nummerFuerAdresse } from './mitglieder';

describe('Mitgliederliste', () => {
  it('nennt über der alten Liste keinen neuen Filter, wenn der Server nicht antwortet', async () => {
    const list = (filter: MemberFilter) =>
      filter.vorname === 'Se' ? EMPTY : of({ treffer: [], anzahl: 0, seite: 1, gesamt: 30 });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideMockServices(),
        { provide: MemberService, useValue: { list } },
      ],
    });
    const fixture = TestBed.createComponent(Mitglieder);
    const seite: HTMLElement = fixture.nativeElement;
    const filtere = async (vorname: string) => {
      const feld = seite.querySelector<HTMLInputElement>('form input')!;
      feld.value = vorname;
      feld.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      return seite.querySelector('.ueberschrift')!.textContent.trim();
    };
    await fixture.whenStable();

    expect(await filtere('S')).toBe('0 Treffer für Vorname „S“');
    expect(await filtere('Se')).toBe('0 Treffer für Vorname „S“');
    expect(await filtere('Sed')).toBe('0 Treffer für Vorname „Sed“');
  });
});

describe('Adresse der Mitgliederliste mit Backend', () => {
  const [mitglied] = initialMembers;
  const inAdresse = (eingabe: string) => nummerFuerAdresse(eingabe, initialMembers);

  it('enthält die Nummer eines Mitglieds, egal wie sie geschrieben ist', () => {
    expect(inAdresse(memberKey(mitglied))).toBe(memberKey(mitglied));
    expect(inAdresse(` ${memberNr(mitglied)} `)).toBe(memberKey(mitglied));
    expect(inAdresse(`${mitglied.nachname} ${memberNr(mitglied)}`)).toBe(memberKey(mitglied));
  });

  it('enthält nie einen Namen oder eine SVN, auch nicht aus dem falschen Feld', () => {
    for (const eingabe of [mitglied.svn, mitglied.svn.slice(0, 4), mitglied.nachname, '2026', '']) {
      expect(inAdresse(eingabe), eingabe).toBe('');
    }
  });
});

describe('Letzter Filter der Mitgliederliste', () => {
  it('ist weg, sobald niemand mehr angemeldet ist', () => {
    const sitzung = signal<Sitzung | null>({ id: '1', name: 'Test', rolle: 'Admin', rechte: [] });
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { sitzung } }],
    });
    const letzter = TestBed.inject(LetzterFilter);
    TestBed.tick();
    letzter.wert = { filter: { vorname: '', nachname: 'Muster', svn: '', nr: '' }, seite: 2 };

    sitzung.set(null);
    TestBed.tick();
    expect(letzter.wert).toBeNull();
  });
});

describe('Seiten der Mitgliederliste', () => {
  const list = vi.fn((_filter: MemberFilter, seite: number) =>
    of({ treffer: initialMembers.slice(0, 2), anzahl: 8742, seite, gesamt: 8742 }),
  );
  let fixture: ComponentFixture<Mitglieder>;
  let seite: HTMLElement;

  const blaettern = () => seite.querySelector('app-blaettern nav')!;
  const klicke = async (beschriftung: string) => {
    [...blaettern().querySelectorAll('button')]
      .find((b) => b.textContent.trim() === beschriftung)!
      .click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    list.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideMockServices(),
        { provide: MemberService, useValue: { list } },
      ],
    });
    fixture = TestBed.createComponent(Mitglieder);
    seite = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('blättert vor und zurück und beginnt nach einem geänderten Filter bei Seite 1', async () => {
    expect(blaettern().textContent).toContain('Seite 1 von 175');
    await klicke('Weiter');
    await klicke('Weiter');
    await klicke('Zurück');
    expect(blaettern().textContent).toContain('Seite 2 von 175');
    expect(list.mock.lastCall![1]).toBe(2);
    expect(TestBed.inject(LetzterFilter).wert!.seite).toBe(2);

    const feld = seite.querySelector<HTMLInputElement>('form input')!;
    feld.value = 'Se';
    feld.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(list.mock.lastCall![1]).toBe(1);
    expect(seite.querySelector('.ueberschrift')!.textContent).toContain('8.742 Treffer');
  });

  it('zeigt bei nur einer Seite nichts zum Blättern', async () => {
    list.mockImplementationOnce((_filter, seite) =>
      of({ treffer: initialMembers, anzahl: 25, seite, gesamt: 25 }),
    );
    const zweite = TestBed.createComponent(Mitglieder);
    await zweite.whenStable();
    expect(zweite.nativeElement.querySelector('app-blaettern nav')).toBeNull();
  });
});
