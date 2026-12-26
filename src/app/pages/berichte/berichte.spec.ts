import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, Subject, of } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { ReportService, ZahlungsZeile } from '../../core/services';
import { MeldungService } from '../../shared/meldung';
import { Berichte } from './berichte';

describe('Export der Berichte', () => {
  const zeile: ZahlungsZeile = {
    member: { year: 2020, num: 200001, vorname: '', nachname: '' },
    zahlung: { jahr: 2026, datum: '10.12.2026', betrag: 59, art: 'Bar' },
  };
  const dateien: { name: string; inhalt: Blob }[] = [];

  beforeEach(() => {
    localStorage.clear();
    dateien.length = 0;
    let inhalt: Blob;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      inhalt = blob;
      return 'blob:test';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      dateien.push({ name: this.download, inhalt });
    });
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
  });

  afterEach(() => vi.restoreAllMocks());

  const zeige = async () => {
    const fixture = TestBed.createComponent(Berichte);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const [mitglieder, zahlungen] = element.querySelectorAll<HTMLButtonElement>('.zeile button');
    return { element, mitglieder, zahlungen };
  };

  it('erzeugt bei einem Ausfall keine Datei und meldet nicht „Keine Einträge“', async () => {
    const reports = TestBed.inject(ReportService);
    // Ohne Wert endet die Anfrage, wenn sie scheitert. Die Meldung dazu zeigt core/http.
    vi.spyOn(reports, 'members').mockReturnValue(EMPTY);
    vi.spyOn(reports, 'payments').mockReturnValue(EMPTY);
    const { mitglieder, zahlungen } = await zeige();
    mitglieder.click();
    zahlungen.click();
    expect(dateien).toEqual([]);
    expect(TestBed.inject(MeldungService).meldung()).toBeNull();
  });

  it('exportiert eine Zahlung ohne Namen mit der Mitgliedsnummer', async () => {
    vi.spyOn(TestBed.inject(ReportService), 'payments').mockReturnValue(of([zeile]));
    const { zahlungen } = await zeige();
    zahlungen.click();
    expect(dateien.length).toBe(1);
    expect(await dateien[0].inhalt.text()).toContain('2020 200001;;;2026;10.12.2026;59,00;Bar');
  });

  it('benennt die Datei nach dem Zeitraum beim Klick, auch wenn er sich danach ändert', async () => {
    const antwort = new Subject<ZahlungsZeile[]>();
    vi.spyOn(TestBed.inject(ReportService), 'payments').mockReturnValue(antwort);
    const { element, zahlungen } = await zeige();
    zahlungen.click();

    const von = element.querySelector('input')!;
    von.value = '01.06.2026';
    von.dispatchEvent(new Event('input'));
    antwort.next([zeile]);
    expect(dateien.map((d) => d.name)).toEqual(['Zahlungen_01.01.2026-10.12.2026.csv']);
  });
});
