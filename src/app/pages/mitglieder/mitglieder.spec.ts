import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { EMPTY, of } from 'rxjs';
import { initialMembers } from '../../core/mock/beispieldaten';
import { provideMockServices } from '../../core/mock/mock-services';
import { memberKey, memberNr } from '../../core/models';
import { AuthService, MemberService, Sitzung } from '../../core/services';
import { MemberFilter, NEUESTE_NUMMER, Sortierung } from '../../core/suche';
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
      return seite.querySelector('.ueberschrift p')!.textContent.trim();
    };
    await fixture.whenStable();

    expect(await filtere('S')).toBe('0 Treffer für Vorname „S“');
    expect(await filtere('Se')).toBe('0 Treffer für Vorname „S“');
    expect(await filtere('Sed')).toBe('0 Treffer für Vorname „Sed“');
  });
});

describe('Mitgliederliste ohne Antwort oder Treffer', () => {
  const leer = { treffer: [], anzahl: 0, seite: 1, gesamt: 30 };
  const list = vi.fn((_filter: MemberFilter) => of(leer));

  async function oeffne() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideMockServices(),
        { provide: MemberService, useValue: { list } },
      ],
    });
    const fixture = TestBed.createComponent(Mitglieder);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const knopf = (text: string) =>
      [...seite.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
    return { fixture, seite, knopf };
  }

  it('zeigt beim ersten Laden einen Ausfall und versucht es auf Wunsch noch einmal', async () => {
    list.mockReturnValueOnce(EMPTY);
    const { fixture, seite, knopf } = await oeffne();
    expect(seite.textContent).toContain('Das konnte nicht geladen werden.');
    knopf('Noch einmal versuchen')!.click();
    await fixture.whenStable();
    expect(seite.querySelector('app-ladefehler')).toBeNull();
    expect(seite.querySelector('h1')!.textContent).toContain('30');
  });

  it('hat „Zurücksetzen“ und „Filter löschen“ nur, wenn ein Feld ausgefüllt ist', async () => {
    const { fixture, seite, knopf } = await oeffne();
    expect(knopf('Zurücksetzen')).toBeUndefined();
    for (const text of ['Zurücksetzen', 'Filter löschen']) {
      const feld = seite.querySelectorAll<HTMLInputElement>('form input')[1];
      feld.value = 'Test Muster';
      feld.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      expect(seite.querySelector('.leer')!.textContent).toContain('in getrennte Felder');
      expect(seite.querySelector('.leer a')!.getAttribute('href')).toBe('/mitglieder/neu');

      knopf(text)!.click();
      await fixture.whenStable();
      expect(list.mock.lastCall![0].nachname).toBe('');
      expect(knopf(text)).toBeUndefined();
      expect(document.activeElement).toBe(seite.querySelector('form input'));
    }
  });
});

describe('Zurück aus der Akte', () => {
  it('stellt mit „zurueck“ Filter, Sortierung und Seite wieder her, sonst nicht', async () => {
    const list = vi.fn((_filter: MemberFilter, seite: number, _sortierung?: Sortierung) =>
      of({ treffer: initialMembers.slice(0, 2), anzahl: 200, seite, gesamt: 200 }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'mitglieder', component: Mitglieder },
          { path: 'akte', children: [] },
        ]),
        provideMockServices(),
        { provide: MemberService, useValue: { list } },
      ],
    });
    const harness = await RouterTestingHarness.create('/mitglieder?nachname=kir');
    const router = TestBed.inject(Router);
    const wahl = {
      filter: { vorname: '', nachname: 'kir', svn: '', nr: '' },
      sortierung: { feld: 'ort', absteigend: true } as const,
      seite: 3,
    };
    const verlasse = async () => {
      await router.navigateByUrl('/akte');
      TestBed.inject(LetzterFilter).wert = wahl;
    };

    await verlasse();
    await router.navigateByUrl('/mitglieder', { info: 'zurueck' });
    await harness.fixture.whenStable();
    expect(list.mock.lastCall).toEqual([wahl.filter, 3, wahl.sortierung]);
    // Der Filter steht wieder in der Adresse, sonst wäre er beim nächsten „Zurück“ weg.
    expect(router.url).toBe('/mitglieder?nachname=kir');

    await verlasse();
    await router.navigateByUrl('/mitglieder');
    await harness.fixture.whenStable();
    expect(list.mock.lastCall).toEqual([{ ...wahl.filter, nachname: '' }, 1, NEUESTE_NUMMER]);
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
    const filter = { vorname: '', nachname: 'Muster', svn: '', nr: '' };
    letzter.wert = { filter, sortierung: NEUESTE_NUMMER, seite: 2 };

    sitzung.set(null);
    TestBed.tick();
    expect(letzter.wert).toBeNull();
  });
});

describe('Seiten der Mitgliederliste', () => {
  const list = vi.fn((_filter: MemberFilter, seite: number, _sortierung?: Sortierung) =>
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

  const kopf = (titel: string) =>
    [...seite.querySelectorAll('th')].find((th) => th.textContent.trim() === titel)!;
  const sortiere = async (titel: string) => {
    kopf(titel).querySelector('button')!.click();
    await fixture.whenStable();
    return list.mock.lastCall!.slice(1);
  };

  it('sortiert über die Überschriften am Server und beginnt dabei bei Seite 1', async () => {
    expect(list.mock.lastCall![2]).toEqual({ feld: 'nr', absteigend: true });
    expect(kopf('Mitgliedsnr.').getAttribute('aria-sort')).toBe('descending');
    await klicke('Weiter');

    expect(await sortiere('Nachname')).toEqual([1, { feld: 'nachname', absteigend: false }]);
    expect(kopf('Nachname').getAttribute('aria-sort')).toBe('ascending');
    expect(kopf('Mitgliedsnr.').hasAttribute('aria-sort')).toBe(false);
    expect(seite.querySelector('.fuss')!.textContent).toContain('Sortiert nach Nachname, aufsteig');

    expect(await sortiere('Nachname')).toEqual([1, { feld: 'nachname', absteigend: true }]);
    await klicke('Weiter');
    expect(list.mock.lastCall!.slice(1)).toEqual([2, { feld: 'nachname', absteigend: true }]);
    expect(await sortiere('Mitgliedsnr.')).toEqual([1, NEUESTE_NUMMER]);
    expect(kopf('SVN').querySelector('button')).toBeNull();
  });

  it('sortiert am Handy über die Auswahl und behält das bei einem neuen Filter', async () => {
    const auswahl = seite.querySelector<HTMLSelectElement>('.sortieren select')!;
    expect(auswahl.value).toBe('nr');
    expect([...auswahl.options].map((o) => o.value)).not.toContain('svn');
    auswahl.value = 'vorname';
    auswahl.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(list.mock.lastCall![2]).toEqual({ feld: 'vorname', absteigend: false });

    seite.querySelector<HTMLButtonElement>('.sortieren button')!.click();
    await fixture.whenStable();
    expect(seite.querySelector('.sortieren button')!.textContent).toContain('Absteigend');

    const feld = seite.querySelector<HTMLInputElement>('form input')!;
    feld.value = 'Se';
    feld.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(list.mock.lastCall![2]).toEqual({ feld: 'vorname', absteigend: true });
  });

  it('zeigt Nachname und Vorname getrennt, der Link nennt den ganzen Namen', () => {
    const [m] = initialMembers;
    const zeile = seite.querySelector('tbody tr')!;
    expect(zeile.querySelector('td.vorname')!.textContent.trim()).toBe(m.vorname);
    const link = zeile.querySelector('a')!;
    expect(link.getAttribute('aria-label')).toBe(`${m.vorname} ${m.nachname}`);
    expect(link.textContent).toContain(m.nachname);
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
