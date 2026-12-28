import { ZUSATZ_MENUE } from '../zusatz.backend';
import { MENUE } from './menuepunkte';

it('hat im Menü die vereinbarte Reihenfolge, auch mit Backend', () => {
  expect([...MENUE, ...ZUSATZ_MENUE].map((p) => p.text)).toEqual([
    'Übersicht',
    'Kalender',
    'Mitglieder',
    'Aufgaben',
    'Nachrichten',
    'Dienstplan',
    'Dateien',
    'Leistungen',
    'Berichte',
    'Zugänge',
    'Protokoll',
  ]);
});
