import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from '../app';
import { Antrag } from '../core/antrag';
import { provideMockServices } from '../core/mock/mock-services';
import { SpracheService } from '../i18n/sprache.service';
import { Antragsblatt } from './antragsblatt';
import { DruckService } from './druck.service';

const ANTRAG: Antrag = {
  nr: '2026 208642',
  titel: '',
  vorname: 'Emine',
  nachname: 'Beispielova',
  geburt: '17.06.1962',
  svn: '4736 170662',
  geschlecht: 'weiblich',
  staatsangehoerigkeit: 'Österreich',
  adresse: 'Musterstraße 1, 1100 Wien',
  telefon: '',
  email: '',
  sprache: 'Türkisch',
  dienstgeber: 'Bäckerei Beispiel',
  dienstgeberAdresse: '',
  dienstgeberTelefon: '',
  beitragsjahr: 2026,
  zahlung: null,
};

describe('Antragsblatt', () => {
  async function zeige(antrag: Antrag): Promise<string[]> {
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    const fixture = TestBed.createComponent(Antragsblatt);
    fixture.componentRef.setInput('antrag', antrag);
    await vi.waitFor(async () => {
      await fixture.whenStable();
      expect(fixture.nativeElement.textContent).toContain('datenschutz@example.com');
    });
    return [...fixture.nativeElement.querySelectorAll('.blatt')].map((seite: HTMLElement) =>
      seite.textContent.replace(/\s+/g, ' '),
    );
  }

  it('hat zwei Seiten mit Dienstgeber, Beitrag und der Person für den Datenschutz', async () => {
    const [vorne, hinten] = await zeige(ANTRAG);
    expect(vorne).toContain('Bäckerei Beispiel');
    expect(vorne).toContain('Mitgliedsbeitrag beträgt 59,00 € und ist gleich');
    expect(vorne).toContain('Mitgliedsbeitrag 2026: offen');
    expect(hinten).toContain('wenden Sie sich bitte an Frau Defne Duru, datenschutz@example.com');
  });

  it('nennt keinen Betrag, wenn er für das Jahr nicht bekannt ist', async () => {
    const [vorne] = await zeige({ ...ANTRAG, beitragsjahr: 2020 });
    expect(vorne).toContain('Der nicht refundierbare Mitgliedsbeitrag ist gleich');
  });

  it('bleibt deutsch, auch wenn die Oberfläche türkisch ist', async () => {
    TestBed.configureTestingModule({ providers: [provideMockServices()] });
    TestBed.inject(SpracheService).sprache.set('tr');
    const fixture = TestBed.createComponent(Antragsblatt);
    fixture.componentRef.setInput('antrag', ANTRAG);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Mitgliedsbeitrag 2026: offen');
    TestBed.inject(SpracheService).sprache.set('de');
  });

  it('liegt erst im Druckbereich, wenn die Angaben zum Datenschutz da sind', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    const druck = TestBed.inject(DruckService);
    const fixture = TestBed.createComponent(App);
    druck.antrag.set(ANTRAG);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.druckbereich')).toBeNull();
    druck.verein.set({ datenschutzPerson: 'Erfunden', datenschutzEmail: 'a@example.com' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.druckbereich')).not.toBeNull();
    // Das Blatt selbst wird erst jetzt nachgeladen.
    await vi.waitFor(() =>
      expect(fixture.nativeElement.querySelector('.druckbereich').textContent).toContain(
        'Erfunden',
      ),
    );
  });

  it('druckt erst, wenn das nachgeladene Blatt im Dokument steht', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
    let gedruckt = '';
    vi.stubGlobal('print', () => {
      gedruckt = document.querySelector('.druckbereich app-antragsblatt')?.textContent ?? '';
    });
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { load: () => Promise.resolve() },
    });
    TestBed.createComponent(App);
    // Beides gibt es in jsdom nicht.
    HTMLImageElement.prototype.decode = () => Promise.resolve();
    TestBed.inject(DruckService).druckeEinmal(ANTRAG);
    await vi.waitFor(() => expect(gedruckt).toContain('Mitgliedsbeitrag'));
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'fonts');
    Reflect.deleteProperty(HTMLImageElement.prototype, 'decode');
  });
});
