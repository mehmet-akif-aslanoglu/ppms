import { Dialog } from '@angular/cdk/dialog';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, Subject, firstValueFrom, of } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { MemberAkte } from '../../core/models';
import { AuthService, MemberService, TerminService } from '../../core/services';
import { MeldungService } from '../../shared/meldung';
import { Mitglied } from './mitglied';
import { kontaktTeile } from './stammdaten';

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

  it('unterscheidet einen Ausfall von einem Mitglied, das es nicht gibt', async () => {
    const get = vi.spyOn(TestBed.inject(MemberService), 'get').mockReturnValue(EMPTY);
    fixture = TestBed.createComponent(Mitglied);
    fixture.componentRef.setInput('nr', KEY);
    seite = fixture.nativeElement;
    await fixture.whenStable();
    expect(seite.textContent).toContain('Das konnte nicht geladen werden.');
    expect(seite.textContent).not.toContain('gibt es nicht');
    expect(seite.querySelector('app-kopfleiste nav a')!.textContent).toContain('Mitglieder');

    get.mockRestore();
    seite.querySelector<HTMLButtonElement>('app-ladefehler button')!.click();
    await fixture.whenStable();
    expect(seite.querySelector('app-ladefehler')).toBeNull();
    expect(seite.querySelector('h1')!.textContent).toBeTruthy();

    fixture.componentRef.setInput('nr', '1999-000000');
    await fixture.whenStable();
    expect(seite.querySelector('app-ladefehler')).toBeNull();
    expect(seite.textContent).toContain('Dieses Mitglied gibt es nicht.');
  });

  it('zeigt beim Wechsel nie die alte Akte unter der neuen Nummer', async () => {
    await oeffne(KEY, 'Notizen');
    const antwort = new Subject<MemberAkte | null>();
    vi.spyOn(TestBed.inject(MemberService), 'get').mockReturnValue(antwort);
    fixture.componentRef.setInput('nr', '2020-201926');
    await fixture.whenStable();
    expect(seite.querySelector('h1')).toBeNull();
    expect(seite.textContent).toContain('Wird geladen …');
    expect(seite.querySelector('app-kopfleiste [aria-current=page]')!.textContent).toBe('Mitglied');

    antwort.next(TestBed.inject(MockStore).finde('2020-201926')!);
    await fixture.whenStable();
    expect(seite.querySelector('h1')!.textContent).toContain('Kırdal');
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

  it('zeigt das neueste Dokument oben', async () => {
    TestBed.inject(MockStore).aendern(KEY, ({ member, detail }) => ({
      member,
      detail: {
        ...detail,
        docs: [
          { name: 'a.pdf', datum: '21.05.2019' },
          { name: 'b.pdf', datum: '03.12.2026' },
          { name: 'c.pdf', datum: '03.12.2026' },
        ],
      },
    }));
    await oeffne(KEY, 'Dokumente');
    const namen = [...dokumente()].map((d) => d.querySelector('span')!.textContent);
    expect(namen).toEqual(['b.pdf', 'c.pdf', 'a.pdf']);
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

  it('macht Nummern und E-Mail-Adressen antippbar, anderen Text nicht', async () => {
    const links = (name: 'mobil' | 'email' | 'adresse', wert: string) =>
      kontaktTeile(name, wert).map((teil) => teil.link);
    expect(links('mobil', '+43 (660) 000-00/00')).toEqual(['tel:+436600000000']);
    expect(links('mobil', '+43 (0)660 000 00 00')).toEqual(['tel:+436600000000']);
    expect(links('mobil', '01 23456, nur abends')).toEqual(['tel:0123456', null]);
    expect(links('email', 'a@example.com')).toEqual(['mailto:a@example.com']);
    expect(links('email', '–')).toEqual([null]);
    expect(links('adresse', 'Weg 12345, 1100 Wien')).toEqual([null]);

    await oeffne(KEY, 'Notizen');
    expect(seite.querySelector('.stammdaten dt')!.textContent).toBe('Mobil');
    expect(seite.querySelector('.stammdaten dd a')!.getAttribute('href')).toMatch(/^tel:\+43\d+$/);
  });

  /** Das Feld und „Speichern“ in dem Dialog, der gerade offen ist. */
  async function schreibe(text: string): Promise<void> {
    await fixture.whenStable();
    const feld = document.querySelector<HTMLTextAreaElement>('#eintrag')!;
    feld.value = text;
    feld.dispatchEvent(new Event('input'));
    await bestaetige();
  }

  async function bestaetige(): Promise<void> {
    await fixture.whenStable();
    document.querySelector('.dialog-fenster form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  const knopf = (text: string): HTMLButtonElement =>
    [...seite.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text,
    )!;
  const akte = () => TestBed.inject(MockStore).finde(KEY)!;

  const meldung = () => TestBed.inject(MeldungService).meldung()!;

  it('sagt nach einer Zahlung, was gebucht wurde und noch fehlt', async () => {
    const setStatus = vi.spyOn(TestBed.inject(MemberService), 'setStatus');
    TestBed.inject(MockStore).aendern(KEY, ({ member, detail }) => ({
      member: { ...member, status: 'Passiv', marks: { ...member.marks, 2026: 'offen' } },
      detail: { ...detail, payments: detail.payments.filter((p) => p.jahr < 2026) },
    }));
    await oeffne(KEY, 'Zahlungen');
    const zahle = async (wert: string) => {
      knopf('Zahlung erfassen').click();
      await fixture.whenStable();
      const dialog = document.querySelector('app-zahlung-dialog')!;
      const jahr = dialog.querySelector('select')!;
      jahr.selectedIndex = [...jahr.options].findIndex((o) => o.textContent.includes('2026'));
      jahr.dispatchEvent(new Event('change'));
      const betrag = dialog.querySelector<HTMLInputElement>('input.eingabe')!;
      betrag.value = wert;
      betrag.dispatchEvent(new Event('input'));
      await bestaetige();
      return String(meldung().text).replace(/\s/g, ' ');
    };

    expect(await zahle('30')).toBe(
      '30,00 € für 2026 gespeichert, noch 29,00 € offen. Mitglied ist passiv.',
    );
    expect(setStatus).not.toHaveBeenCalled();
    meldung().knopf!.tun();
    expect(setStatus).toHaveBeenCalledWith(KEY, 'Aktiv');
    await fixture.whenStable();

    expect(await zahle('29')).toBe('29,00 € gespeichert, 2026 ist bezahlt');
    expect(meldung().knopf).toBeUndefined();
  });

  it('macht den Wechsel des Status rückgängig, auch wenn schon eine andere Akte offen ist', async () => {
    await oeffne(KEY, 'Notizen');
    const vorher = akte().member.status;
    knopf('Weitere Aktionen').click();
    await fixture.whenStable();
    document.querySelector<HTMLButtonElement>('.menue-liste button')!.click();
    await fixture.whenStable();
    expect(akte().member.status).not.toBe(vorher);
    expect(meldung().knopf!.text).toBe('Rückgängig');

    fixture.componentRef.setInput('nr', '2020-201926');
    await fixture.whenStable();
    meldung().knopf!.tun();
    await fixture.whenStable();
    expect(akte().member.status).toBe(vorher);
    expect(seite.querySelector('h1')!.textContent).toContain('Kırdal');
  });

  it('legt eine Notiz an, zeigt sie oben, ändert und löscht sie', async () => {
    await oeffne(KEY, 'Notizen');
    const oben = () => seite.querySelector('app-akten-hinweise')!.textContent;
    const davor = akte().detail.notes.length;

    knopf('Notiz anlegen').click();
    await schreibe('   ');
    expect(document.querySelector('#eintrag-fehler')).not.toBeNull();
    expect(akte().detail.notes.length).toBe(davor);
    await schreibe(' Bitte anrufen ');
    expect(document.querySelector('#eintrag')).toBeNull();
    expect(akte().detail.notes[0].text).toBe('Bitte anrufen');
    expect(oben()).toContain('Bitte anrufen');

    knopf('Notiz bearbeiten').click();
    await schreibe('Erledigt');
    expect(oben()).toContain('Erledigt');

    knopf('Notiz löschen').click();
    await bestaetige();
    expect(akte().detail.notes.length).toBe(davor);
    expect(oben()).not.toContain('Erledigt');
  });

  it('setzt auf die Sperrliste und hebt auf, der Eintrag bleibt', async () => {
    await oeffne(KEY, 'Sperrliste');
    expect(seite.querySelector('.gesperrt')).toBeNull();
    knopf('Auf die Sperrliste setzen').click();
    await schreibe('Erfundener Grund');
    expect(seite.querySelector('.gesperrt')!.textContent).toContain('Erfundener Grund');
    expect(seite.querySelector('.gesperrt h2')!.textContent).toContain('Auf der Sperrliste');
    expect(knopf('Auf die Sperrliste setzen')).toBeUndefined();

    knopf('Aufheben').click();
    await bestaetige();
    expect(seite.querySelector('.gesperrt')).toBeNull();
    expect(akte().detail.sperrliste[0].aufgehobenAm).toBe('10.12.2026');
    expect(seite.querySelector('app-eintrag')!.textContent).toContain('aufgehoben am 10.12.2026');
  });

  it('weist ab 3-mal „Nicht erschienen“ darauf hin und fasst die Termine zusammen', async () => {
    const store = TestBed.inject(MockStore);
    await oeffne('2024-206327', 'Termine');
    expect(seite.querySelector('app-akten-hinweise')!.textContent).toContain('3-mal');
    expect(seite.querySelector('.mehr.allein')!.textContent).toContain(
      'Gesamt: 4 · Erschienen: 0 · Nicht erschienen: 3 · Abgesagt: 0',
    );

    store.termine.update((alle) =>
      alle.map((t) => (t.datum === '06.10.2026' ? { ...t, anwesenheit: 'Erschienen' } : t)),
    );
    await oeffne('2024-206327', 'Termine');
    expect(seite.querySelector('app-akten-hinweise')!.textContent).not.toContain('-mal');
  });

  it('zeigt Name und Geburtsdatum in den Stammdaten nur mit dem Recht dazu', async () => {
    const auth = TestBed.inject(AuthService);
    await firstValueFrom(auth.login('defne.duru', 'demo1234'));
    const felder = async () => {
      await oeffne(KEY, 'Notizen');
      knopf('Bearbeiten').click();
      await fixture.whenStable();
      const texte = document.querySelector('.dialog-fenster')!.textContent;
      TestBed.inject(Dialog).closeAll();
      return ['Vorname', 'Nachname', 'Geburtsdatum'].filter((feld) => texte.includes(feld));
    };
    expect(await felder()).toEqual(['Vorname', 'Nachname', 'Geburtsdatum']);
    // Dann gilt der Ablauf „Daten prüfen“.
    TestBed.inject(MockStore).aendern(KEY, ({ member, detail }) => ({
      member,
      detail: { ...detail, datenPruefen: true },
    }));
    expect(await felder()).toEqual([]);

    TestBed.inject(MockStore).aendern(KEY, ({ member, detail }) => ({
      member,
      detail: { ...detail, datenPruefen: false },
    }));
    const sitzung = auth.sitzung()!;
    sitzung.rechte = sitzung.rechte.filter((recht) => recht !== 'name_aendern');
    expect(await felder()).toEqual([]);
  });
});
