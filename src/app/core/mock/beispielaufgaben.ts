import { Aufgabe } from '../models';
import { personId } from './beispielpersonen';

/** Erfundene Aufgaben rund um den 10.12.2026, den „heutigen“ Tag der Demo. */
const aufgabe = (id: string, text: string, werte: Partial<Aufgabe> = {}): Aufgabe => ({
  id,
  text,
  notiz: '',
  fuerId: werte.fuer ? personId(werte.fuer) : '',
  fuer: '',
  bis: '',
  mitgliedNr: '',
  mitglied: '',
  angelegtVonId: personId(werte.angelegtVon ?? 'Defne Duru'),
  angelegtVon: 'Defne Duru',
  angelegtAm: '07.12.2026',
  erledigtVon: '',
  erledigtAm: '',
  ...werte,
});

export const BEISPIELAUFGABEN: Aufgabe[] = [
  aufgabe('a1', 'Formulare für die Arbeitnehmerveranlagung nachdrucken', { bis: '10.12.2026' }),
  aufgabe('a2', 'Wegen Mietvertrag zurückrufen', {
    fuer: 'Defne Duru',
    bis: '10.12.2026',
    mitgliedNr: '2019-200716',
    notiz: 'Am besten am Nachmittag erreichbar.',
  }),
  aufgabe('a3', 'Kaffee und Tee für den Warteraum besorgen', {
    bis: '08.12.2026',
    angelegtVon: 'Nazlı Şenova',
  }),
  aufgabe('a4', 'Unterlagen für die Pensionsberatung vorbereiten', {
    fuer: 'Taner Kumsal',
    bis: '10.12.2026',
    angelegtVon: 'Taner Kumsal',
  }),
  aufgabe('a5', 'Aushang zu den Öffnungszeiten über die Feiertage aufhängen', {
    fuer: 'Defne Duru',
    bis: '15.12.2026',
  }),
  aufgabe('a6', 'Dienstplan für Jänner abstimmen', {
    bis: '18.12.2026',
    angelegtVon: 'Kerem Öztepe',
  }),
  aufgabe('a7', 'Drucker im Beratungsraum prüfen lassen', { angelegtVon: 'Selin Arıkol' }),
  aufgabe('a8', 'Einladung zum Jahresausklang verschicken', {
    bis: '09.12.2026',
    erledigtVon: 'Nazlı Şenova',
    erledigtAm: '09.12.2026',
  }),
  aufgabe('a9', 'Toner nachbestellen', {
    fuer: 'Defne Duru',
    erledigtVon: 'Defne Duru',
    erledigtAm: '07.12.2026',
  }),
];
