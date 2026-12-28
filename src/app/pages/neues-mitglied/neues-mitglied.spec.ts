import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dialog } from '@angular/cdk/dialog';
import { Router, provideRouter } from '@angular/router';
import { EMPTY, Subject, firstValueFrom } from 'rxjs';
import { initialMembers } from '../../core/mock/beispieldaten';
import { provideMockServices } from '../../core/mock/mock-services';
import { MemberAkte, memberKey, memberName, memberNr } from '../../core/models';
import { DEMO_LOGIN } from '../../core/demo';
import { AuthService, MemberService } from '../../core/services';
import { DruckService } from '../../shared/druck.service';
import { MeldungService } from '../../shared/meldung';
import { Entwurf } from './entwurf';
import { NeuesMitgliedSeite } from './neues-mitglied';

const KEY = '2026-208642';

describe('Neues Mitglied', () => {
  let fixture: ComponentFixture<NeuesMitgliedSeite>;
  let seite: HTMLElement;

  async function schickeAb(): Promise<void> {
    seite.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }
  const blatt = () => seite.querySelector('app-antragsblatt')!.textContent;
  const druckknopf = () => seite.querySelector('.drucken');
  const akte = () => firstValueFrom(TestBed.inject(MemberService).get(KEY));

  async function tippe(beschriftung: string, wert: string): Promise<void> {
    const label = [...seite.querySelectorAll('label')].find(
      (l) => l.textContent.trim() === beschriftung,
    )!;
    const feld = seite.querySelector<HTMLInputElement>(`#${label.htmlFor}`)!;
    feld.value = wert;
    feld.dispatchEvent(new Event('input'));
    feld.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  /** Geht von Schritt 2 zurück zu den Stammdaten. */
  async function zurueck(): Promise<void> {
    seite.querySelector<HTMLButtonElement>('button.zurueck')!.click();
    await fixture.whenStable();
  }

  const schritt = () => seite.querySelector('[role=status]')!.textContent;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(NeuesMitgliedSeite);
    seite = fixture.nativeElement;
    await fixture.whenStable();
    await schickeAb();
  });

  it('lässt erst nach dem Speichern drucken, dann mit der richtigen Nummer', async () => {
    expect(druckknopf()).toBeNull();
    expect(blatt()).not.toContain('2026 2086');

    await schickeAb();
    expect(await akte()).not.toBeNull();
    expect(druckknopf()).not.toBeNull();
    expect(blatt()).toContain('2026 208642');
  });

  it('legt den unterschriebenen Antrag zum Mitglied und öffnet die Akte', async () => {
    await schickeAb();
    seite.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    await schickeAb();
    expect((await akte())?.detail.aufnahme?.antragUnterschrieben).toBe(true);
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/mitglieder', KEY]);
  });

  it('wählt Geschlecht und „von uns erfahren“ nicht vor und speichert beides leer', async () => {
    await zurueck();
    expect(seite.querySelector('input[name=geschlecht]:checked')).toBeNull();
    expect(seite.querySelector<HTMLSelectElement>('select[aria-labelledby=quelle]')!.value).toBe(
      '',
    );
    await schickeAb();
    await schickeAb();
    const { detail } = (await akte())!;
    expect([detail.geschlecht, detail.survey]).toEqual(['', '']);
  });

  it('warnt nur, wenn die SVN nicht zum Geburtsdatum passt', async () => {
    await zurueck();
    // Erfunden, die Prüfziffer 4 passt, das Datum nicht.
    await tippe('SVN', '1234 020180');
    expect(seite.querySelector('.feld-warnung')!.textContent).toContain(
      'Passt nicht zum Geburtsdatum. Bitte prüfen.',
    );
    await schickeAb();
    expect(schritt()).toContain('Schritt 2');
  });

  it('lässt eine SVN mit weniger als 10 Ziffern nicht durch, eine leere schon', async () => {
    await zurueck();
    await tippe('SVN', '1237');
    await schickeAb();
    expect(schritt()).toContain('Schritt 1');
    expect(seite.textContent).toContain('SVN muss 10 Ziffern haben');

    await tippe('SVN', '');
    await schickeAb();
    expect(schritt()).toContain('Schritt 2');
  });
});

describe('Neues Mitglied mit vergebener SVN', () => {
  const [vorhanden] = initialMembers;
  let fixture: ComponentFixture<NeuesMitgliedSeite>;
  let navigate: ReturnType<typeof vi.spyOn>;

  const dialog = () => document.querySelector('app-doppelt-dialog');
  const knopf = () => dialog()!.querySelector<HTMLButtonElement>('button[type=submit]')!;

  async function weiterMit(status: 'Aktiv' | 'Passiv'): Promise<void> {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await firstValueFrom(TestBed.inject(MemberService).setStatus(memberKey(vorhanden), status));
    const auth = TestBed.inject(AuthService);
    await firstValueFrom(auth.login(DEMO_LOGIN.benutzername, DEMO_LOGIN.passwort));
    fixture = TestBed.createComponent(NeuesMitgliedSeite);
    const seite: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();
    const feld = [...seite.querySelectorAll<HTMLInputElement>('input')].find(
      (i) => i.value === '1237 010180',
    )!;
    feld.value = vorhanden.svn;
    feld.dispatchEvent(new Event('input'));
    seite.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }

  afterEach(() => TestBed.inject(Dialog).closeAll());

  it('bietet bei einem passiven Mitglied an, es wieder zu aktivieren', async () => {
    await weiterMit('Passiv');
    expect(dialog()!.textContent).toContain(memberName(vorhanden));
    expect(dialog()!.textContent).toContain(memberNr(vorhanden));
    expect(dialog()!.textContent).toContain('Passiv');
    expect(knopf().textContent).toContain('Wieder aktivieren');

    knopf().click();
    await fixture.whenStable();
    const akte = await firstValueFrom(TestBed.inject(MemberService).get(memberKey(vorhanden)));
    expect(akte!.member.status).toBe('Aktiv');
    expect(navigate).toHaveBeenCalledWith(['/mitglieder', memberKey(vorhanden)]);
    expect(fixture.nativeElement.querySelector('[role=status]').textContent).toContain('Schritt 1');
    fixture.destroy();
    expect(TestBed.inject(Entwurf).wert).toBeNull();
  });

  it('bietet bei einem aktiven Mitglied an, die Akte zu öffnen', async () => {
    await weiterMit('Aktiv');
    expect(knopf().textContent).toContain('Akte öffnen');
    knopf().click();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/mitglieder', memberKey(vorhanden)]);
    fixture.destroy();
    expect(TestBed.inject(Entwurf).wert).toBeNull();
  });

  it('bleibt nach „SVN ändern“ bei den Stammdaten und markiert die SVN', async () => {
    await weiterMit('Aktiv');
    expect(dialog()!.textContent).toContain(`Geburtsdatum ${vorhanden.geburt}`);
    expect(dialog()!.textContent).toContain('SVN ändern');
    dialog()!.querySelector<HTMLButtonElement>('footer button[type=button]')!.click();
    await fixture.whenStable();
    expect(dialog()).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role=status]').textContent).toContain('Schritt 1');
    const feld: HTMLInputElement = fixture.nativeElement.querySelector('.svn input');
    expect(document.activeElement).toBe(feld);
    expect(feld.selectionEnd! - feld.selectionStart!).toBe(vorhanden.svn.length);
    fixture.destroy();
    expect(TestBed.inject(Entwurf).wert).not.toBeNull();
  });
});

describe('Neues Mitglied: Eingaben', () => {
  let fixture: ComponentFixture<NeuesMitgliedSeite>;
  let seite: HTMLElement;

  async function oeffne(): Promise<void> {
    fixture = TestBed.createComponent(NeuesMitgliedSeite);
    seite = fixture.nativeElement;
    await fixture.whenStable();
  }

  async function tippe(beschriftung: string, wert: string): Promise<void> {
    const label = [...seite.querySelectorAll('label')].find(
      (l) => l.textContent.replace('*', '').trim() === beschriftung,
    )!;
    const feld = seite.querySelector<HTMLInputElement>(`#${label.htmlFor}`)!;
    feld.value = wert;
    feld.dispatchEvent(new Event('input'));
    feld.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  const wert = (beschriftung: string) => {
    const label = [...seite.querySelectorAll('label')].find(
      (l) => l.textContent.replace('*', '').trim() === beschriftung,
    )!;
    return seite.querySelector<HTMLInputElement>(`#${label.htmlFor}`)!.value;
  };

  async function klicke(text: string, wurzel: ParentNode = document): Promise<void> {
    [...wurzel.querySelectorAll('button')].find((b) => b.textContent.trim() === text)!.click();
    await fixture.whenStable();
  }

  async function weiter(): Promise<void> {
    seite.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }

  const schritt = () => seite.querySelector('[role=status]')!.textContent;
  const neuladen = () => {
    const ereignis = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(ereignis);
    return ereignis.defaultPrevented;
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const auth = TestBed.inject(AuthService);
    await firstValueFrom(auth.login(DEMO_LOGIN.benutzername, DEMO_LOGIN.passwort));
    await oeffne();
  });

  afterEach(async () => {
    TestBed.inject(Dialog).closeAll();
    await firstValueFrom(TestBed.inject(AuthService).logout());
  });

  it('merkt sich die Eingaben samt Schritt und verwirft sie nur auf Nachfrage', async () => {
    expect(seite.textContent).not.toContain('Verwerfen');
    expect(neuladen()).toBe(false); // Vorausgefülltes zählt nicht.

    await tippe('Vorname', 'Ada');
    expect(neuladen()).toBe(true);
    await weiter();
    fixture.destroy();
    await oeffne();
    expect(schritt()).toContain('Schritt 2');
    expect(seite.textContent).toContain('Die Eingaben von vorher sind noch da.');

    await klicke('Verwerfen', seite);
    expect(schritt()).toContain('Schritt 2');
    await klicke('Verwerfen', document.querySelector('app-rueckfrage-dialog')!);
    expect(schritt()).toContain('Schritt 1');
    expect(wert('Vorname')).toBe('Test');
    expect(seite.textContent).not.toContain('Verwerfen');
    expect(seite.textContent).not.toContain('noch da');
  });

  it('bricht ohne eigene Eingaben sofort ab, sonst erst nach einer Rückfrage', async () => {
    const { navigate } = TestBed.inject(Router);
    await klicke('Abbrechen', seite);
    expect(document.querySelector('app-rueckfrage-dialog')).toBeNull();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/mitglieder']);

    fixture.destroy();
    await oeffne();
    await tippe('Vorname', 'Ada');
    await klicke('Abbrechen', seite);
    await klicke('Weiter bearbeiten', document.querySelector('app-rueckfrage-dialog')!);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(wert('Vorname')).toBe('Ada');

    await klicke('Abbrechen', seite);
    await klicke('Verwerfen', document.querySelector('app-rueckfrage-dialog')!);
    expect(navigate).toHaveBeenCalledTimes(2);
    fixture.destroy();
    await oeffne();
    expect(wert('Vorname')).toBe('Test');
    expect(seite.textContent).not.toContain('noch da');
  });

  it('lässt einen selbst getippten Betrag beim Wechsel des Jahres stehen', async () => {
    // Im Dezember gibt es nur ein Beitragsjahr zur Wahl, deshalb direkt am Formular.
    const { jahr } = fixture.componentInstance['beitrag'].controls;
    await weiter();
    jahr.setValue(2027);
    await fixture.whenStable();
    expect(wert('Betrag in €')).toBe('59,00');
    await tippe('Betrag in €', '30');
    jahr.setValue(2026);
    await fixture.whenStable();
    expect(wert('Betrag in €')).toBe('30,00');

    // Auch wenn man die Seite dazwischen verlassen hat.
    fixture.destroy();
    await oeffne();
    fixture.componentInstance['beitrag'].controls.jahr.setValue(2027);
    await fixture.whenStable();
    expect(wert('Betrag in €')).toBe('30,00');
  });

  it('zählt nach „Weiter“ mit, wie viele Angaben noch zu prüfen sind', async () => {
    const knopf = () =>
      [...seite.querySelectorAll<HTMLButtonElement>('form footer button')].find((b) =>
        b.textContent.includes('prüfen'),
      );
    await tippe('Vorname', '');
    await tippe('Nachname', '');
    expect(knopf()).toBeUndefined();

    await weiter();
    expect(knopf()!.textContent).toContain('Noch 2 Angaben prüfen');
    const aktiv = () => document.activeElement!.id;
    const erstes = aktiv();
    knopf()!.click();
    await fixture.whenStable();
    expect(aktiv()).not.toBe(erstes);
    knopf()!.click();
    await fixture.whenStable();
    expect(aktiv()).toBe(erstes);

    await tippe('Vorname', 'Ada');
    expect(knopf()!.textContent).toContain('Noch 1 Angabe prüfen');
    await tippe('Nachname', 'Muster');
    expect(knopf()).toBeUndefined();
  });

  it('holt einen entfernten Kontakt an dieselbe Stelle zurück', async () => {
    const werte = () =>
      [...seite.querySelectorAll<HTMLInputElement>('.kontakt input')].map((i) => i.value);
    const meldung = TestBed.inject(MeldungService);
    const vorher = werte();
    const entferne = async () => {
      seite.querySelector<HTMLButtonElement>('.kontakt button')!.click();
      await fixture.whenStable();
    };
    await entferne();
    expect(werte()).toEqual(vorher.slice(1));
    meldung.drueckeKnopf();
    await fixture.whenStable();
    expect(werte()).toEqual(vorher);

    await entferne();
    fixture.destroy();
    expect(meldung.meldung()).toBeNull();
  });

  it('zeigt eine Zahlung in der Vorschau erst ab Schritt 2', async () => {
    const blatt = () => seite.querySelector('app-antragsblatt .beitrag')!.textContent;
    expect(blatt()).not.toContain('bezahlt am');
    await weiter();
    expect(blatt()).toContain('bezahlt am');
  });

  it('führt im letzten Schritt zuerst zum Drucken und dann zu „Fertig“', async () => {
    vi.spyOn(TestBed.inject(DruckService), 'drucke').mockImplementation(() => {});
    await weiter();
    await weiter();
    expect(seite.querySelector('.angelegt')!.textContent).toContain('Test Muster');
    expect(seite.querySelector('.angelegt')!.textContent).toContain('2026 208642');
    expect(seite.textContent).not.toContain('Abbrechen');
    const kraeftig = () => seite.querySelector('form .primaer')!.textContent.trim();
    expect(kraeftig()).toBe('Antrag drucken');
    expect(document.activeElement).toBe(seite.querySelector('.drucken'));
    await klicke('Antrag drucken', seite);
    expect(kraeftig()).toBe('Fertig');
  });

  it('sagt beim Anlegen erst nach kurzer Zeit, dass gespeichert wird', async () => {
    const antwort = new Subject<MemberAkte>();
    vi.spyOn(TestBed.inject(MemberService), 'create').mockReturnValue(antwort);
    await weiter();
    const knopf = () => seite.querySelector('form button[type=submit]')!;
    await weiter();
    expect(knopf().getAttribute('aria-disabled')).toBe('true');
    expect(knopf().textContent).toContain('Mitglied anlegen');
    await vi.waitFor(() => expect(knopf().textContent).toContain('Wird gespeichert …'));
    antwort.complete();
    await fixture.whenStable();
    expect(knopf().getAttribute('aria-disabled')).toBeNull();
    expect(knopf().textContent).toContain('Mitglied anlegen');
  });

  it('vergisst die Eingaben beim Abmelden', async () => {
    await tippe('Vorname', 'Ada');
    fixture.destroy();
    const auth = TestBed.inject(AuthService);
    await firstValueFrom(auth.logout());
    TestBed.tick();
    await firstValueFrom(auth.login(DEMO_LOGIN.benutzername, DEMO_LOGIN.passwort));
    await oeffne();
    expect(wert('Vorname')).toBe('Test');
  });

  it('warnt bei gleichem Namen und Geburtsdatum, aber nur einmal', async () => {
    const [{ vorname, nachname, geburt }] = initialMembers;
    await tippe('Vorname', vorname.toUpperCase());
    await tippe('Nachname', nachname);
    await tippe('Geburtsdatum', geburt);
    await tippe('SVN', '');
    await weiter();
    const dialog = document.querySelector('app-namensgleich-dialog')!;
    expect(dialog.textContent).toContain(memberNr(initialMembers[0]));
    expect(schritt()).toContain('Schritt 1');

    await klicke('Trotzdem anlegen', dialog);
    expect(schritt()).toContain('Schritt 2');
    await klicke('Zurück', seite);
    await weiter();
    expect(schritt()).toContain('Schritt 2');
  });

  it('bleibt in Schritt 1, wenn die Suche nach Doppelten ausfällt', async () => {
    vi.spyOn(TestBed.inject(MemberService), 'list').mockReturnValue(EMPTY);
    await weiter();
    expect(schritt()).toContain('Schritt 1');
  });

  it.each([true, false])('verlassen während des Anlegens, Erfolg: %s', async (erfolg) => {
    const antwort = new Subject<MemberAkte>();
    vi.spyOn(TestBed.inject(MemberService), 'create').mockReturnValue(antwort);
    await tippe('Vorname', 'Ada');
    await weiter();
    await weiter();
    fixture.destroy();
    if (erfolg) antwort.next({ member: initialMembers[0] } as MemberAkte);
    antwort.complete(); // Bei einem Fehler kommt vom Server nichts.
    await oeffne();
    if (!erfolg) await klicke('Zurück', seite);
    expect(wert('Vorname')).toBe(erfolg ? 'Test' : 'Ada');
  });

  it('nimmt im Dezember einen Beitrag für beide Jahre', async () => {
    await weiter();
    expect(seite.querySelector('#jahr')!.textContent.trim()).toBe('2026/2027');
    await weiter();
    const akte = await firstValueFrom(TestBed.inject(MemberService).get('2026-208642'));
    expect(akte!.detail.payments.map((z) => z.jahr)).toEqual([2026]);
    expect(akte!.member.marks).toEqual({ 2026: 'bezahlt', 2027: 'bezahlt' });
  });

  it('legt ohne Zahlung an, wenn später gezahlt wird', async () => {
    const create = vi.spyOn(TestBed.inject(MemberService), 'create');
    await weiter();
    seite.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    await fixture.whenStable();
    expect(seite.querySelector('app-antragsblatt')!.textContent).toContain('offen');
    await weiter();
    expect(create.mock.calls[0][0].zahlung).toBeNull();
    const akte = await firstValueFrom(TestBed.inject(MemberService).get('2026-208642'));
    expect(akte!.detail.payments).toEqual([]);
    expect(akte!.member.marks).toEqual({});
    expect(akte!.detail.sprache).toBe('Türkisch, Deutsch');
  });

  it('zeigt einen falschen Kontakt am Feld und geht nicht weiter', async () => {
    const feld = seite.querySelector<HTMLInputElement>('input[type=tel]')!;
    feld.value = 'abc';
    feld.dispatchEvent(new Event('input'));
    await weiter();
    expect(schritt()).toContain('Schritt 1');
    expect(seite.querySelector('.kontakt .feld-fehler')!.textContent).toContain('Telefonnummer');
    expect(feld.getAttribute('aria-invalid')).toBe('true');
  });

  it('trägt den Ort zur PLZ ein, überschreibt aber nichts Getipptes', async () => {
    await tippe('PLZ', '4020');
    expect(wert('Ort')).toBe('Linz');
    await tippe('Ort', 'Musterdorf');
    await tippe('PLZ', '1100');
    expect(wert('Ort')).toBe('Musterdorf');
  });
});
