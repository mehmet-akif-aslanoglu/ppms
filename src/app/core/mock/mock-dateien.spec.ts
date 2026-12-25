import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom } from 'rxjs';
import { MeldungService } from '../../shared/meldung';
import { DateienService } from '../services';
import { DateienDemo } from './mock-dateien';
import { provideMockServices } from './mock-services';

describe('Dateien in der Demo', () => {
  let dateien: DateienDemo;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideMockServices(), DateienDemo] });
    dateien = TestBed.inject(DateienDemo);
  });

  const hole = <T>(anfrage: Observable<T>) => firstValueFrom(anfrage, { defaultValue: 'nein' });
  const namen = async (anfrage: Observable<{ name: string }[]>) =>
    (await firstValueFrom(anfrage)).map((e) => e.name);
  const meldung = () => TestBed.inject(MeldungService).meldung()?.text;
  const pdf = (name: string) => new File(['x'], name);

  it('hängt bei doppelten Namen eine Nummer an', async () => {
    await hole(dateien.hochladen('', pdf('willkommen.pdf')));
    expect(await namen(dateien.dateien('', ''))).toEqual(['willkommen (2).pdf', 'Willkommen.pdf']);
  });

  it('lehnt vergebene Namen, andere Endungen und Kreise ab', async () => {
    const neu = { name: 'formulare', oberordnerId: '' };
    expect(await hole(dateien.ordnerAnlegen(neu))).toBe('nein');
    expect(meldung()).toBe('Diesen Namen gibt es hier schon');

    const umbenannt = { name: 'Willkommen.txt', ordnerId: '' };
    expect(await hole(dateien.aendern('d5', umbenannt))).toBe('nein');

    const kreis = { name: 'Formulare', oberordnerId: 'o2' };
    expect(await hole(dateien.ordnerAendern('o1', kreis))).toBe('nein');
  });

  it('sucht in allen Ordnern ohne Rücksicht auf Akzente', async () => {
    expect(await namen(dateien.dateien('', 'PENSIÓN'))).toEqual([
      'Antrag Alterspension.pdf',
      'Checkliste Pension.pdf',
    ]);
  });

  it('legt beim Löschen eines Ordners alles darin in den Papierkorb', async () => {
    await hole(dateien.ordnerLoeschen('o1'));
    expect(await namen(dateien.ordner())).toEqual(['Anleitungen', 'Vorlagen']);
    const weg = await firstValueFrom(dateien.papierkorb());
    expect(weg.find((d) => d.id === 'd1')?.lagIn).toBe('Formulare / Pension');

    // Den Ordner gibt es nicht mehr, also kommt die Datei nach ganz oben.
    await hole(dateien.wiederherstellen('d1'));
    expect(await namen(dateien.dateien('', ''))).toContain('Antrag Alterspension.pdf');
  });

  it('wird erst beim ersten Aufruf geladen', async () => {
    const dienst = TestBed.inject(DateienService);
    expect(dienst.dateiAdresse('d5')).toBeNull();
    expect(await namen(dienst.ordner())).toContain('Formulare');
  });
});
