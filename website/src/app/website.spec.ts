import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Dialog } from '@angular/cdk/dialog';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Sprachumschalter } from '../../../src/app/shared/sprachumschalter';
import { App } from './app';
import { routes } from './app.routes';
import { Leistung, Tag, Termin } from './buchung';

const LEISTUNGEN: Leistung[] = [
  { id: '1', name: 'Jahresausgleich 1 Person', gruppe: 'Jahresausgleich/ANV', dauer: 20 },
  { id: '4', name: 'Pensionsanträge', gruppe: 'Andere Leistungen', dauer: 60 },
];
const TAGE: Tag[] = Array.from({ length: 8 }, (_, i) => ({
  datum: `${String(i + 4).padStart(2, '0')}.03.2027`,
  zeiten: ['09:00', '09:20'],
}));
const TERMIN: Termin = {
  datum: '04.03.2027',
  von: '09:20',
  dauer: 20,
  leistung: 'Jahresausgleich 1 Person',
  status: 'Offen',
};

describe('Website', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    // 23:30 UTC ist in Wien schon der nächste Tag.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-03-02T23:30:00Z'));
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    TestBed.inject(Dialog).closeAll();
    http.verify();
    vi.useRealTimers();
  });

  const fertig = () => harness.fixture.whenStable();
  const seite = () => harness.routeNativeElement!;
  const text = () => seite().textContent.replace(/\s+/g, ' ');
  const finde = <T extends Element = HTMLInputElement>(wahl: string) =>
    seite().querySelector<T & HTMLElement>(wahl)!;
  const knopf = (beschriftung: string, wurzel: ParentNode = seite()) =>
    [...wurzel.querySelectorAll('button')].find((b) => b.textContent.trim() === beschriftung)!;

  async function klick(element: HTMLElement) {
    element.click();
    await fertig();
  }

  async function antworte(adresse: string, inhalt: object | null, status = 200) {
    const anfrage = http.expectOne(`/api/buchung${adresse}`);
    anfrage.flush(inhalt, { status, statusText: String(status) });
    await fertig();
    return anfrage.request.body;
  }

  async function tippe(wahl: string, wert: string) {
    const feld = finde<HTMLInputElement>(wahl);
    feld.value = wert;
    feld.dispatchEvent(new Event(feld.tagName === 'SELECT' ? 'change' : 'input'));
    await fertig();
  }

  async function oeffne(adresse: string) {
    await harness.navigateByUrl(adresse);
    await fertig();
  }

  /** Startseite bis zu den freien Tagen. */
  async function waehleLeistung() {
    await oeffne('/');
    await antworte('/leistungen', LEISTUNGEN);
    await tippe('select', '1');
    return antworte('/zeiten', TAGE);
  }

  async function fuelleRest() {
    await klick(finde('.tage button'));
    await klick(knopf('09:20'));
    await tippe('input[autocomplete=name]', ' Ada Beispiel ');
    await tippe('input[autocomplete=tel]', '+43 660 000 00 00');
    await tippe('input[autocomplete=email]', 'ada@example.com');
    await klick(finde('input[type=checkbox]'));
  }

  async function fuelleAus() {
    await waehleLeistung();
    await fuelleRest();
  }

  const absenden = () => klick(finde('button[type=submit]'));

  it('bucht einen Termin und schickt bei Doppelklick nur einmal', async () => {
    const zeiten = await waehleLeistung();
    // Ab morgen in Wien, 31 Tage.
    expect(zeiten).toEqual({ leistungId: '1', von: '04.03.2027', bis: '03.04.2027' });
    expect(seite().querySelectorAll('optgroup')).toHaveLength(2);
    expect(seite().querySelectorAll('.tage button')).toHaveLength(6);
    await klick(knopf('Weitere Tage'));
    expect(seite().querySelectorAll('.tage button')).toHaveLength(8);
    await klick(knopf('Weitere Tage'));
    expect(await antworte('/zeiten', [{ datum: '05.04.2027', zeiten: ['10:00'] }])).toEqual({
      leistungId: '1',
      von: '04.04.2027',
      bis: '02.05.2027',
    });
    expect(seite().querySelectorAll('.tage button')).toHaveLength(9);
    expect(knopf('Weitere Tage')).toBeUndefined();

    await fuelleRest();
    finde('button[type=submit]').click();
    await absenden();
    expect(await antworte('', { an: 'a…@example.com' }, 202)).toEqual({
      leistungId: '1',
      datum: '04.03.2027',
      von: '09:20',
      name: 'Ada Beispiel',
      telefon: '+43 660 000 00 00',
      email: 'ada@example.com',
      nachricht: '',
      sprache: 'de',
      datenschutz: true,
    });
    expect(text()).toContain('Bitte E-Mail an a…@example.com öffnen');
    expect(seite().querySelector('form')).toBeNull();
    expect(Object.keys(localStorage)).toEqual(['ppms.sprache']);
    expect(Object.keys(sessionStorage)).toEqual([]);
  });

  it('zeigt Fehler am Feld, setzt den Fokus und schickt nichts', async () => {
    await oeffne('/');
    await antworte('/leistungen', LEISTUNGEN);
    document.body.append(harness.fixture.nativeElement);
    await absenden();
    expect(document.activeElement).toBe(finde('select'));
    expect(text()).toContain('Bitte Tag und Uhrzeit wählen');
    expect(text()).toContain('Bitte bestätigen');
    await tippe('input[autocomplete=email]', 'a@example.com, b@example.com');
    expect(text()).toContain('Bitte nur eine E-Mail-Adresse eingeben');
    harness.fixture.nativeElement.remove();
  });

  it('lädt die Zeiten neu, wenn die Zeit vergeben ist, und behält die Eingaben', async () => {
    await fuelleAus();
    await absenden();
    await antworte('', null);
    await antworte('/zeiten', [{ datum: '04.03.2027', zeiten: ['09:00'] }]);
    expect(text()).toContain('gerade vergeben');
    expect(finde<HTMLInputElement>('input[autocomplete=name]').value).toBe(' Ada Beispiel ');
    expect(knopf('09:20')).toBeUndefined();
    await klick(knopf('09:00'));
    await absenden();
    expect((await antworte('', { code: 'zu_viele_versuche' }, 429)).von).toBe('09:00');
    expect(text()).toContain('Gerade geht keine weitere Buchung.');
    expect(text()).not.toContain('15 Minuten');
    await absenden();
    await antworte('', { code: 'mail_fehlgeschlagen' }, 503);
    expect(text()).toContain('in ein paar Minuten');
    expect(finde('input[autocomplete=email]').value).toBe('ada@example.com');
  });

  it('sagt, wenn nichts frei ist', async () => {
    await oeffne('/');
    await antworte('/leistungen', LEISTUNGEN);
    await tippe('select', '4');
    await antworte('/zeiten', []);
    await antworte('/zeiten', []);
    expect(text()).toContain('keine freien Zeiten');
  });

  it('zeigt, wenn die Buchung aus oder der Server nicht erreichbar ist', async () => {
    await oeffne('/');
    await antworte('/leistungen', {}, 502);
    expect(text()).toContain('nicht erreichbar');
    await klick(knopf('Noch einmal versuchen'));
    await antworte('/leistungen', { code: 'buchung_aus' }, 503);
    expect(text()).toContain('derzeit nicht möglich');
    expect(seite().querySelector('button')).toBeNull();
  });

  it('wechselt die Sprache und schickt sie mit', async () => {
    const umschalter = TestBed.createComponent(Sprachumschalter);
    // TestBed hängt dabei die Seite aus, und ohne sie schickt der Knopf das Formular nicht ab.
    document.body.append(harness.fixture.nativeElement);
    await fuelleAus();
    umschalter.nativeElement.querySelector('[aria-label="Türkçe"]').click();
    await fertig();
    expect(text()).toContain('Randevu al');
    expect(text()).toContain('Vergi iadesi, 1 kişi · 20 dk');
    expect(text()).toContain('Bilgileriniz');
    await absenden();
    expect((await antworte('', { an: 'a…@example.com' }, 202)).sprache).toBe('tr');
    expect(text()).toContain('a…@example.com adresine');
  });

  it('hat Kopf mit Logo, Umschalter und Seitentitel', async () => {
    const app = TestBed.createComponent(App);
    await app.whenStable();
    expect(app.nativeElement.querySelector('img[alt=Perspektive]')).not.toBeNull();
    expect(app.nativeElement.querySelectorAll('input[type=radio]')).toHaveLength(2);
    expect(document.title).toBe('Termin buchen – Perspektive');
  });

  it('bestätigt erst beim Klick und nimmt das Token aus der Adresse', async () => {
    await oeffne('/bestaetigen#geheim');
    expect(TestBed.inject(Router).url).toBe('/bestaetigen');
    expect(TestBed.inject(Location).path(true)).toBe('/bestaetigen');
    expect(await antworte('/ansehen', TERMIN)).toEqual({ token: 'geheim' });
    expect(text()).toContain('Jahresausgleich 1 Person');
    expect(text()).toContain('Donnerstag, 4. März 2027');
    knopf('Termin bestätigen').click();
    await klick(knopf('Termin bestätigen'));
    expect(await antworte('/bestaetigen', { ...TERMIN, status: 'Geplant' })).toEqual({
      token: 'geheim',
    });
    expect(text()).toContain('Ihr Termin ist bestätigt.');
    expect(knopf('Termin bestätigen')).toBeUndefined();
  });

  it('sagt beim Bestätigen, dass es schon 2 Termine gibt', async () => {
    await oeffne('/bestaetigen#geheim');
    await antworte('/ansehen', TERMIN);
    await klick(knopf('Termin bestätigen'));
    await antworte('/bestaetigen', { code: 'zu_viele_versuche' }, 429);
    expect(text()).toContain('Es gibt schon 2 kommende Termine.');
  });

  it('nimmt nur einfache E-Mail-Adressen, schon vor dem Senden', async () => {
    await oeffne('/');
    await antworte('/leistungen', LEISTUNGEN);
    for (const [adresse, gut] of [
      ['jörg@example.com', false],
      ['a<b@example.com', false],
      ["o'neil.a+b_%-1@example.com", true],
    ] as const) {
      await tippe('input[autocomplete=email]', adresse);
      finde('input[autocomplete=email]').dispatchEvent(new Event('blur'));
      await fertig();
      expect(text().includes('Vor dem @ bitte nur'), adresse).toBe(!gut);
    }
  });

  it('führt von einer vergebenen Zeit zurück zur Auswahl', async () => {
    await oeffne('/bestaetigen#geheim');
    await antworte('/ansehen', TERMIN);
    await klick(knopf('Termin bestätigen'));
    await antworte('/bestaetigen', null);
    expect(text()).toContain('inzwischen vergeben');
    await klick(finde('a.knopf'));
    expect(TestBed.inject(Router).url).toBe('/');
    await antworte('/leistungen', LEISTUNGEN);
  });

  it('sagt erst nach der Rückfrage ab', async () => {
    await oeffne('/termin#geheim');
    await antworte('/ansehen', { ...TERMIN, status: 'Geplant' });
    await klick(knopf('Termin absagen'));
    expect(document.body.textContent).not.toContain('Abbrechen');
    await klick(knopf('Termin behalten', document));
    await klick(knopf('Termin absagen'));
    await klick(knopf('Ja, absagen', document));
    await antworte('/absagen', { ...TERMIN, status: 'Abgesagt' });
    expect(text()).toContain('Der Termin ist abgesagt.');
  });

  it('erklärt einen abgelaufenen Link und das Neuladen', async () => {
    await oeffne('/termin#alt');
    await antworte('/ansehen', { code: 'link_ungueltig' }, 404);
    expect(text()).toContain('Dieser Link gilt nicht mehr.');
    // Nach dem Neuladen steht das Token nicht mehr in der Adresse.
    await oeffne('/bestaetigen');
    expect(text()).toContain('Link in der E-Mail noch einmal');
  });
});
