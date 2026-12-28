import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, lastValueFrom, toArray } from 'rxjs';
import { MeldungService } from '../../shared/meldung';
import { NeueSperre, NeuerTermin, Termin } from '../models';
import { DienstplanService, LeistungService, TerminService } from '../services';
import { provideHttpDienste } from './http-services';

const SPERRE: NeueSperre = {
  von: '10.12.2026',
  bis: '11.12.2026',
  zeit: null,
  grund: 'Feiertag',
  notiz: '',
};
const TERMIN: NeuerTermin = {
  datum: '10.12.2026',
  von: '09:00',
  dauer: 30,
  leistungId: '1',
  beraterId: '',
  mitgliedNr: '',
  name: 'Test Muster',
  telefon: '',
  notiz: '',
};
const LEISTUNG = {
  name: 'Test',
  gruppe: 'Andere Leistungen',
  topic: 'Sonstiges',
  dauer: 30,
  online: false,
  aktiv: true,
} as const;

describe('HTTP: Leistungen, Dienstplan und Termine', () => {
  let server: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpDienste(), provideHttpClientTesting()],
    });
    server = TestBed.inject(HttpTestingController);
    TestBed.inject(TerminService);
    server.expectOne('/api/sitzung').flush({ id: '3', name: 'Test', rolle: 'Admin', rechte: [] });
  });

  afterEach(() => server.verify());

  /** Schickt die Anfrage, prüft Methode und Inhalt und liefert, was ankommt. */
  async function pruefe<T>(
    anfrage: Observable<T>,
    methode: string,
    adresse: string,
    inhalt: unknown,
    antwort: object | null,
  ): Promise<T[]> {
    const werte = lastValueFrom(anfrage.pipe(toArray()));
    const gesendet = server.expectOne(adresse);
    expect(gesendet.request.method).toBe(methode);
    expect(gesendet.request.body).toEqual(inhalt);
    gesendet.flush(antwort);
    return werte;
  }

  it('Leistungen: laden, anlegen, ändern', async () => {
    const dienst = TestBed.inject(LeistungService);
    const eine = { ...LEISTUNG, id: '1' };
    expect(await pruefe(dienst.list(), 'GET', '/api/leistungen', null, [eine])).toEqual([[eine]]);
    expect(
      await pruefe(dienst.create(LEISTUNG), 'POST', '/api/leistungen', LEISTUNG, eine),
    ).toEqual([eine]);
    const neu = { ...LEISTUNG, name: 'Anders' };
    const inhalt = { vorher: LEISTUNG, neu };
    await pruefe(dienst.update(eine, neu), 'PUT', '/api/leistungen/1', inhalt, eine);
  });

  it('Dienstplan: Zeitraum per POST, ein Tag mit dem bisherigen Stand', async () => {
    const dienst = TestBed.inject(DienstplanService);
    const zeitraum = { von: '01.12.2026', bis: '05.12.2026' };
    await pruefe(
      dienst.list(zeitraum.von, zeitraum.bis),
      'POST',
      '/api/dienstplan/filtern',
      zeitraum,
      [],
    );
    const tag = { anwesend: ['3'], rezeptionId: '3' };
    const adresse = '/api/dienstplan/10.12.2026';
    // 204 ohne Inhalt: Trotzdem kommt ein Wert.
    for (const [vorher, neu] of [
      [null, tag],
      [tag, null],
    ]) {
      const inhalt = { vorher, neu };
      expect(
        await pruefe(dienst.setzeDienst('10.12.2026', vorher, neu), 'PUT', adresse, inhalt, null),
      ).toEqual([true]);
    }
  });

  it('Dienstplan: 409 und 422 ergeben false ohne Meldung, ein Ausfall keinen Wert', async () => {
    const dienst = TestBed.inject(DienstplanService);
    const antworte = async (status: number, code: string) => {
      const werte = lastValueFrom(dienst.setzeDienst('10.12.2026', null, null).pipe(toArray()));
      server
        .expectOne('/api/dienstplan/10.12.2026')
        .flush({ code }, { status, statusText: 'Fehler' });
      return werte;
    };
    expect(await antworte(409, 'inzwischen_geaendert')).toEqual([false]);
    expect(await antworte(422, 'ungueltig')).toEqual([false]);
    expect(TestBed.inject(MeldungService).meldung()).toBeNull();
    expect(await antworte(500, 'serverfehler')).toEqual([]);
  });

  it('Sperren: anlegen, ändern, löschen', async () => {
    const dienst = TestBed.inject(DienstplanService);
    const eine = { ...SPERRE, id: '7' };
    expect(
      await pruefe(dienst.sperreAnlegen(SPERRE), 'POST', '/api/sperren', SPERRE, eine),
    ).toEqual([eine]);
    const neu = { ...SPERRE, notiz: 'Neu' };
    const inhalt = { vorher: SPERRE, neu };
    await pruefe(dienst.sperreAendern(eine, neu), 'PUT', '/api/sperren/7', inhalt, eine);
    expect(
      await pruefe(dienst.sperreLoeschen('7'), 'DELETE', '/api/sperren/7', null, null),
    ).toEqual([null]);
  });

  it('Termine: filtern, beim Mitglied, anlegen, ändern, absagen', async () => {
    const dienst = TestBed.inject(TerminService);
    const filter = { von: '10.12.2026', bis: '10.12.2026', mitAbgesagten: true };
    await pruefe(
      dienst.list(filter.von, filter.bis, true),
      'POST',
      '/api/termine/filtern',
      filter,
      [],
    );
    await pruefe(
      dienst.vonMitglied('2019-200716'),
      'GET',
      '/api/mitglieder/2019-200716/termine',
      null,
      [],
    );
    const einer = { ...TERMIN, id: '5' };
    expect(await pruefe(dienst.create(TERMIN), 'POST', '/api/termine', TERMIN, einer)).toEqual([
      einer,
    ]);
    // id, Name der Person, Status und Anwesenheit gehen nicht mit.
    const alt: Termin = { ...einer, berater: '', status: 'Geplant', anwesenheit: '' };
    const neu = { ...TERMIN, von: '10:00' };
    // Ist niemand mehr frei, kommt null als Wert.
    expect(
      await pruefe(dienst.update(alt, neu), 'PUT', '/api/termine/5', { vorher: TERMIN, neu }, null),
    ).toEqual([null]);
    const absagen = '/api/termine/5/absagen';
    await pruefe(dienst.absagen(alt), 'POST', absagen, { vorher: TERMIN }, einer);

    const da = { vorher: TERMIN, anwesenheit: 'Erschienen' };
    await pruefe(
      dienst.setAnwesenheit(alt, 'Erschienen'),
      'PUT',
      '/api/termine/5/anwesenheit',
      da,
      einer,
    );

    // Inzwischen geändert: null statt der allgemeinen Meldung.
    const werte = lastValueFrom(dienst.absagen(alt).pipe(toArray()));
    server
      .expectOne(absagen)
      .flush({ code: 'inzwischen_geaendert' }, { status: 409, statusText: 'Konflikt' });
    expect(await werte).toEqual([null]);
    expect(TestBed.inject(MeldungService).meldung()).toBeNull();
  });

  it('meldet einen Ausfall nur, wenn die Abfrage nicht leise ist', async () => {
    const meldung = TestBed.inject(MeldungService);
    const termine = TestBed.inject(TerminService);
    const dienstplan = TestBed.inject(DienstplanService);
    const faellt = async (anfrage: Observable<unknown>, adresse: string) => {
      const werte = lastValueFrom(anfrage.pipe(toArray()));
      server.expectOne(adresse).flush('', { status: 500, statusText: 'Fehler' });
      expect(await werte).toEqual([]);
    };

    await faellt(termine.list('1', '1', false, true), '/api/termine/filtern');
    await faellt(dienstplan.list('1', '1', true), '/api/dienstplan/filtern');
    expect(meldung.meldung()).toBeNull();
    await faellt(termine.list('1', '1'), '/api/termine/filtern');
    expect(meldung.meldung()?.text).toContain('nicht erreichbar');
  });
});
