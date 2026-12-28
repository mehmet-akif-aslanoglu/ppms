import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { Datei } from '../../core/models';
import { AuthService, DateienService } from '../../core/services';
import { MeldungService } from '../../shared/meldung';
import { Hochladen } from './hochladen';

describe('Hochladen', () => {
  const sitzung = signal<{ id: string } | null>({ id: '1' });
  let antwort: (datei: File) => Observable<Datei>;
  let geschickt: string[];
  let upload: Hochladen;

  const datei = (name: string) => new File(['x'], name);

  beforeEach(() => {
    sitzung.set({ id: '1' });
    geschickt = [];
    const hochladen = (_: string, d: File) => {
      geschickt.push(d.name);
      return antwort(d);
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { sitzung } },
        { provide: DateienService, useValue: { hochladen } },
      ],
    });
    upload = TestBed.inject(Hochladen);
    TestBed.tick();
  });

  it('nennt den Grund und meldet die Anzahl nur, wenn alles geklappt hat', () => {
    const meldung = TestBed.inject(MeldungService).meldung;
    antwort = (d) =>
      d.name === 'b.pdf' ? throwError(() => new Error('Zu groß')) : of({} as Datei);
    upload.starte('', [datei('a.pdf'), datei('b.pdf'), datei('c.pdf')]);
    expect(geschickt).toEqual(['a.pdf', 'b.pdf', 'c.pdf']);
    expect(upload.abgelehnt()).toEqual([{ name: 'b.pdf', grund: 'Zu groß' }]);
    expect(upload.angekommen()).toBe(2);
    expect(meldung()).toBeNull();

    upload.starte('', [datei('d.pdf')]);
    expect(meldung()?.text).toEqual({ satz: 'dateienHochgeladenEins', werte: { n: 1 } });
    upload.starte('', [datei('e.pdf'), datei('f.pdf')]);
    expect(meldung()?.text).toEqual({ satz: 'dateienHochgeladen', werte: { n: 2 } });
  });

  it('schickt nach dem Abmelden nichts mehr und vergisst die Namen', () => {
    antwort = () => new Subject<Datei>();
    upload.starte('', [datei('virus.exe'), datei('a.pdf'), datei('b.pdf')]);
    expect(upload.abgelehnt()).toHaveLength(1);

    sitzung.set(null);
    TestBed.tick();
    sitzung.set({ id: '2' });
    TestBed.tick();
    expect(upload.stand()).toBeNull();
    expect(upload.abgelehnt()).toEqual([]);
    expect(geschickt).toEqual(['a.pdf']);
  });
});
