import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, firstValueFrom, of } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { MemberService, TerminService } from '../../core/services';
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

  /** Das erste Feld ist für beliebige Dokumente, das zweite für den Antrag. */
  async function waehle(datei: File, feld = 1): Promise<void> {
    const eingabe = seite.querySelectorAll<HTMLInputElement>('input[type=file]')[feld];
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

  it('lädt auch ein Word-Dokument hoch, ohne den Antrag zu ändern', async () => {
    const members = TestBed.inject(MemberService);
    const ablegen = vi.spyOn(members, 'dokumentAblegen');
    const antrag = vi.spyOn(members, 'antragAblegen');
    await oeffne(KEY, 'Dokumente');
    const datei = new File(['x'], 'brief.docx');
    await waehle(datei, 0);
    expect(ablegen).toHaveBeenCalledWith(KEY, datei);
    expect(antrag).not.toHaveBeenCalled();
    expect(dokumente()[0].textContent).toContain('brief.docx');

    await waehle(new File(['x'], 'liste.xlsx'), 0);
    expect(seite.textContent).toContain('Nur PDF, Foto oder Word möglich');
    expect(ablegen).toHaveBeenCalledTimes(1);
  });

  it('lädt Word herunter, ohne neuen Tab', async () => {
    const members = TestBed.inject(MemberService);
    vi.spyOn(members, 'dokumentAdresse').mockImplementation(
      (_key: string, id: string) => `/d/${id}`,
    );
    const akte = await firstValueFrom(members.get(KEY));
    const docs = ['a.pdf', 'b.docx'].map((name) => ({ name, id: name, datum: '01.12.2026' }));
    vi.spyOn(members, 'get').mockReturnValue(of({ ...akte!, detail: { ...akte!.detail, docs } }));
    await oeffne(KEY, 'Dokumente');
    const ziele = [...seite.querySelectorAll('.dokument a')].map((a) => a.getAttribute('target'));
    expect(ziele).toEqual(['_blank', null]);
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
      detail: { ...detail, docs: [{ name: 'Antrag.pdf', datum: '01.12.2026', id: '7' }] },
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

  it('zeigt „Daten prüfen“ und nimmt den Hinweis erst nach dem Speichern weg', async () => {
    const members = TestBed.inject(MemberService);
    const geprueft = vi.spyOn(members, 'datenGeprueft');
    await oeffne('2020-201926', 'Beratungen');
    // Ohne Geburtsdatum steht ein Strich da und kein Alter.
    const eckdaten = () => seite.querySelector('.eckdaten')!.textContent!;
    expect(eckdaten()).toContain('Geboren –');
    expect(eckdaten()).not.toContain('Jahre');

    seite.querySelector<HTMLButtonElement>('app-daten-hinweis button')!.click();
    await fixture.whenStable();
    const dialog = document.querySelector('app-daten-pruefen-dialog')!;
    const felder = dialog.querySelectorAll<HTMLInputElement>('input');
    expect([...felder].map((f) => f.value)).toEqual(['Nermin', 'Kırdal', '']);
    const absenden = async () => {
      dialog.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };
    const tippe = (i: number, wert: string) => {
      felder[i].value = wert;
      felder[i].dispatchEvent(new Event('input'));
    };

    await absenden();
    expect(geprueft).not.toHaveBeenCalled();
    expect(dialog.textContent).toContain('Bitte ausfüllen');

    // Scheitert das Speichern, bleibt der Dialog mit den Eingaben offen.
    tippe(2, '03.11.1957');
    geprueft.mockReturnValueOnce(EMPTY);
    await absenden();
    expect(document.querySelector('app-daten-pruefen-dialog')).not.toBeNull();
    expect(seite.querySelector('app-daten-hinweis')).not.toBeNull();

    await absenden();
    expect(geprueft).toHaveBeenLastCalledWith('2020-201926', {
      vorname: 'Nermin',
      nachname: 'Kırdal',
      geburt: '03.11.1957',
    });
    expect(document.querySelector('app-daten-pruefen-dialog')).toBeNull();
    expect(seite.querySelector('app-daten-hinweis')).toBeNull();
    expect(eckdaten()).toContain('03.11.1957');
  });
});
