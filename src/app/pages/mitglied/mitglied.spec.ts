import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, firstValueFrom } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { MeldungService } from '../../shared/meldung';
import { AuthService, MemberService, TerminService } from '../../core/services';
import { Mitglied } from './mitglied';

const KEY = '2019-200716';

describe('Akte', () => {
  let fixture: ComponentFixture<Mitglied>;
  let seite: HTMLElement;

  async function oeffne(nr: string, tab: string): Promise<void> {
    fixture = TestBed.createComponent(Mitglied);
    fixture.componentRef.setInput('nr', nr);
    seite = fixture.nativeElement;
    await fixture.whenStable();
    seite.querySelector<HTMLButtonElement>(`#tab-${tab}`)!.click();
    await fixture.whenStable();
  }

  async function waehle(datei: File): Promise<void> {
    const eingabe = seite.querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(eingabe, 'files', { value: [datei], configurable: true });
    eingabe.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  const dokumente = () => seite.querySelectorAll('.dokument');

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
  });

  it('sagt bei einem Ausfall nicht „Keine Termine“ und lädt auf Wunsch noch einmal', async () => {
    const list = vi.spyOn(TestBed.inject(TerminService), 'vonMitglied').mockReturnValue(EMPTY);
    await oeffne(KEY, 'Termine');
    expect(seite.textContent).toContain('Das konnte nicht geladen werden.');
    expect(seite.textContent).not.toContain('Keine Termine');

    list.mockRestore();
    seite.querySelector<HTMLButtonElement>('app-ladefehler button')!.click();
    await fixture.whenStable();
    expect(seite.querySelector('app-ladefehler')).toBeNull();
    expect(seite.querySelectorAll('tbody tr').length).toBeGreaterThan(0);
  });

  it('lädt den unterschriebenen Antrag auch später noch hoch', async () => {
    const antragAblegen = vi.spyOn(TestBed.inject(MemberService), 'antragAblegen');
    await oeffne(KEY, 'Dokumente');
    const datei = new File(['x'], 'foto.HEIC');
    await waehle(datei);
    expect(antragAblegen).toHaveBeenCalledWith(KEY, true, datei);
    expect(dokumente()[0].textContent).toContain('foto.HEIC');
    // Demo-Dokumente lassen sich nicht öffnen.
    expect(seite.querySelector('.dokument a')).toBeNull();
  });

  it('nimmt weder andere Dateien noch zu große', async () => {
    const antragAblegen = vi.spyOn(TestBed.inject(MemberService), 'antragAblegen');
    await oeffne(KEY, 'Dokumente');
    await waehle(new File(['x'], 'brief.docx', { type: 'application/msword' }));
    expect(seite.textContent).toContain('Nur PDF oder Foto möglich');

    const gross = new File(['x'], 'gross.pdf', { type: 'application/pdf' });
    Object.defineProperty(gross, 'size', { value: 10 * 1024 * 1024 + 1 });
    await waehle(gross);
    expect(seite.textContent).toContain('Die Datei ist größer als 10 MB');
    expect(antragAblegen).not.toHaveBeenCalled();
  });

  it('macht aus einem Dokument vom Server einen Link in einem neuen Tab', async () => {
    const members = TestBed.inject(MemberService);
    vi.spyOn(members, 'dokumentAdresse').mockImplementation((key, id) => `/x/${key}/${id}`);
    TestBed.inject(MockStore).aendern(KEY, ({ member, detail }) => ({
      member,
      detail: {
        ...detail,
        docs: [
          {
            name: 'Antrag.pdf',
            datum: '01.12.2026',
            id: '7',
            beratungId: '',
            hochgeladenVonId: 'p1',
          },
        ],
      },
    }));
    await oeffne(KEY, 'Dokumente');
    const link = seite.querySelector('.dokument a')!;
    expect(link.getAttribute('href')).toBe(`/x/${KEY}/7`);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener');
  });

  it('zeigt bei einer Teilzahlung, was noch offen ist, und jede Zahlung einzeln', async () => {
    const members = TestBed.inject(MemberService);
    const partiell = TestBed.inject(MockStore).start.find(
      (a) => a.member.marks[2026] === 'teilweise',
    )!;
    const key = `${partiell.member.year}-${partiell.member.num}`;
    await firstValueFrom(
      members.addPayment(key, { jahr: 2026, datum: '10.12.2026', betrag: 9, art: 'Bar' }),
    );
    await oeffne(key, 'Zahlungen');

    expect(seite.querySelector('.beitragszeile')!.textContent).toContain(
      '2026 teilweise bezahlt, noch 20,00',
    );
    const zeilen = [...seite.querySelectorAll('tbody tr')].filter((z) =>
      z.querySelector('.kartentitel')!.textContent.includes('2026'),
    );
    expect(zeilen.length).toBe(2);
    for (const zeile of zeilen) expect(zeile.textContent).toContain('noch 20,00');
  });

  it('erklärt ein Jahr, das nach einem Eintritt im Dezember ohne Zahlung bezahlt ist', async () => {
    TestBed.inject(MockStore).aendern(KEY, ({ member, detail }) => ({
      member: {
        ...member,
        year: 2025,
        seit: '03.12.2025',
        marks: { 2025: 'bezahlt', 2026: 'bezahlt' },
      },
      detail: {
        ...detail,
        payments: [{ jahr: 2025, datum: '03.12.2025', betrag: 20, art: 'Bar' }],
      },
    }));
    await oeffne('2025-200716', 'Zahlungen');
    expect(seite.querySelector('.beitragszeile')!.textContent).toContain('2 von 2 Jahren bezahlt');
    const zeilen = [...seite.querySelectorAll('tbody tr')].map((z) => z.textContent);
    expect(zeilen[0]).toContain('2026');
    expect(zeilen[0]).toContain('bezahlt, Eintritt im Dezember');
    expect(zeilen[1]).not.toContain('Eintritt im Dezember');
  });

  it('zeigt die Angaben zur Person und behält beim Bearbeiten ein unbekanntes Land', async () => {
    const members = TestBed.inject(MemberService);
    const { detail } = (await firstValueFrom(members.get(KEY)))!;
    const alt = { ...detail, herkunft: 'Jugoslawien', mobil: 'nur abends' };
    await firstValueFrom(members.updateStammdaten(KEY, detail, alt));
    const speichern = vi.spyOn(members, 'updateStammdaten');
    await oeffne(KEY, 'Dokumente');
    const karte = seite.querySelector('.stammdaten')!;
    for (const text of ['Titel', 'Geschlecht', 'Staatsangehörigkeit', 'Jugoslawien']) {
      expect(karte.textContent).toContain(text);
    }

    karte.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    const dialog = document.querySelector('app-stammdaten-dialog')!;
    // Die alte, unpassende Nummer hält nichts auf, weil sie unverändert ist.
    dialog.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(speichern.mock.calls[0][2].herkunft).toBe('Jugoslawien');
  });

  /** Die Knöpfe je Eintrag, der neueste zuerst. */
  const stifte = () =>
    [...seite.querySelectorAll('app-eintraege li')].map(
      (li) => li.querySelectorAll('button').length,
    );

  it('zeigt Stift und Papierkorb je nach Liste, Person und Recht', async () => {
    const auth = TestBed.inject(AuthService);
    await firstValueFrom(auth.login('defne.duru', 'demo1234'));
    const members = TestBed.inject(MemberService);
    await firstValueFrom(members.addEintrag(KEY, 'sperrliste', 'Eigener'));
    const dokumentKnoepfe = () => [...dokumente()].map((d) => d.querySelectorAll('button').length);
    const oeffneTab = async (tab: string) => {
      seite.querySelector<HTMLButtonElement>(`#tab-${tab}`)!.click();
      await fixture.whenStable();
    };

    const als = async (id: string, rechte: string[]) => {
      vi.spyOn(auth, 'sitzung').mockReturnValue({ id, name: 'X', rolle: '', rechte });
      // Die Seite neu aufbauen, damit sie diese Sitzung sieht.
      await oeffne(KEY, 'Notizen');
    };

    // Jemand Fremder: Notizen ganz, die Sperrliste nur ändern, Dokumente nichts.
    await als('p9', []);
    expect(stifte()).toEqual([2, 2, 2]);
    expect(seite.querySelector('app-eintraege li')!.textContent).toContain('Angelegt am');
    await oeffneTab('Sperrliste');
    expect(stifte()).toEqual([1]);
    await oeffneTab('Dokumente');
    expect(dokumentKnoepfe()).toEqual([0, 0]);

    // Eigenes: d2 ist von p1.
    await als('p1', []);
    await oeffneTab('Sperrliste');
    expect(stifte()).toEqual([2]);
    await oeffneTab('Dokumente');
    expect(dokumentKnoepfe()).toEqual([0, 2]);

    await als('p9', ['fremdes_loeschen']);
    await oeffneTab('Sperrliste');
    expect(stifte()).toEqual([2]);
    await oeffneTab('Dokumente');
    expect(dokumentKnoepfe()).toEqual([2, 2]);
  });

  it('benennt ein Dokument ohne die Endung um', async () => {
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    const speichern = vi.spyOn(TestBed.inject(MemberService), 'renameDokument');
    await oeffne(KEY, 'Dokumente');
    seite.querySelector<HTMLButtonElement>('[aria-label^="Umbenennen"]')!.click();
    await fixture.whenStable();
    const dialog = document.querySelector('app-name-dialog')!;
    const feld = dialog.querySelector('input')!;
    expect(feld.value).toBe('Mitgliedsantrag_2019');
    feld.value = 'Antrag';
    feld.dispatchEvent(new Event('input'));
    dialog.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(speichern).toHaveBeenCalledWith(KEY, 'd1', 'Mitgliedsantrag_2019.pdf', 'Antrag.pdf');
    expect(document.querySelector('app-name-dialog')).toBeNull();
    expect(seite.textContent).toContain('Antrag.pdf');
  });

  it('löscht nichts, wenn man in der Rückfrage abbricht', async () => {
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    const members = TestBed.inject(MemberService);
    const notiz = vi.spyOn(members, 'removeEintrag');
    const dokument = vi.spyOn(members, 'removeDokument');
    const abbrechen = async (knopf: string) => {
      seite.querySelector<HTMLButtonElement>(knopf)!.click();
      await fixture.whenStable();
      const dialog = document.querySelector('app-rueckfrage-dialog')!;
      dialog.querySelector<HTMLButtonElement>('footer button')!.click();
      await fixture.whenStable();
      expect(document.querySelector('app-rueckfrage-dialog')).toBeNull();
    };

    await oeffne(KEY, 'Notizen');
    await abbrechen('app-eintraege [aria-label="Löschen"]');
    seite.querySelector<HTMLButtonElement>('#tab-Dokumente')!.click();
    await fixture.whenStable();
    await abbrechen('.dokument [aria-label^="Löschen"]');
    expect(notiz).not.toHaveBeenCalled();
    expect(dokument).not.toHaveBeenCalled();
  });

  it('meldet eine falsche Datei als Anhang und schickt sie nicht', async () => {
    const addAnhang = vi.spyOn(TestBed.inject(MemberService), 'addAnhang');
    await oeffne(KEY, 'Beratungen');
    seite.querySelector<HTMLButtonElement>('.anhang .cdk-menu-trigger')!.click();
    await fixture.whenStable();
    const punkt = [...document.querySelectorAll<HTMLButtonElement>('.menue-liste button')].find(
      (b) => b.textContent.includes('Anhang hochladen'),
    )!;
    punkt.click();
    await waehle(new File(['x'], 'brief.docx', { type: 'application/msword' }));
    expect(TestBed.inject(MeldungService).meldung()?.text).toBe('Nur PDF oder Foto möglich');
    expect(addAnhang).not.toHaveBeenCalled();

    await waehle(new File(['x'], 'brief.pdf', { type: 'application/pdf' }));
    expect(addAnhang).toHaveBeenCalledWith(KEY, 'b1', expect.any(File));
  });
});
