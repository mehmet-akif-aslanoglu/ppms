/** Die Leistungen des Vereins, dazu erfundene Termine und ein erfundener Dienstplan, passend zum festen Datum in heute.ts (Donnerstag, 10.12.2026). */
import {
  Anwesenheit,
  Dienst,
  LEISTUNGSGRUPPEN,
  Leistung,
  Sperre,
  Termin,
  TerminStatus,
  memberKey,
  memberName,
} from '../models';
import { initialMembers } from './beispieldaten';
import { PERSONEN } from './beispielpersonen';

const [DEFNE, TANER, NAZLI, KEREM, SELIN] = PERSONEN.map((p) => p.id);
const [ANV, ANDERE] = LEISTUNGSGRUPPEN;

// prettier-ignore
export const LEISTUNGEN: Leistung[] = [
  { id: 'l1', name: 'Jahresausgleich 1 Person', gruppe: ANV, topic: 'Steuerausgleich', dauer: 20, online: true, aktiv: true },
  { id: 'l2', name: 'Jahresausgleich 2 Personen', gruppe: ANV, topic: 'Steuerausgleich', dauer: 40, online: false, aktiv: true },
  { id: 'l3', name: 'ANV Folgetermin', gruppe: ANV, topic: 'Steuerausgleich', dauer: 20, online: true, aktiv: true },
  { id: 'l4', name: 'Pensionsanträge', gruppe: ANDERE, topic: 'Pension', dauer: 60, online: true, aktiv: true },
  { id: 'l5', name: 'Andere B.', gruppe: ANDERE, topic: 'Sonstiges', dauer: 15, online: true, aktiv: true },
  { id: 'l6', name: 'Staatsbürgerschaft', gruppe: ANDERE, topic: 'Sonstiges', dauer: 60, online: true, aktiv: true },
  { id: 'l7', name: 'Aufenthaltsanträge MA 35', gruppe: ANDERE, topic: 'Sonstiges', dauer: 30, online: true, aktiv: true },
  { id: 'l8', name: 'Mindestsicherung MA40', gruppe: ANDERE, topic: 'Sozialrecht', dauer: 40, online: true, aktiv: true },
  { id: 'l9', name: 'Familienbeihilfe', gruppe: ANDERE, topic: 'Sozialrecht', dauer: 25, online: true, aktiv: true },
  { id: 'l10', name: 'Gerichtliches Verfahren - Beratung', gruppe: ANDERE, topic: 'Sonstiges', dauer: 30, online: true, aktiv: true },
  { id: 'l11', name: 'Wohnungsvergabe 1.Antrag', gruppe: ANDERE, topic: 'Mietrecht', dauer: 60, online: true, aktiv: true },
  { id: 'l12', name: 'Wohnungsvergabe - Dokumente hochladen', gruppe: ANDERE, topic: 'Mietrecht', dauer: 30, online: true, aktiv: true },
];

/** Ohne Person ('') heißt „Allgemein“, eine bestimmte Person ist die Ausnahme. */
type Zeile = [
  datum: string,
  von: string,
  leistung: string,
  beraterId: string,
  wer: number | string,
  notiz: string,
  status?: TerminStatus | Anwesenheit,
];
// Vier Termine liegen als Ausnahme außerhalb der Öffnungszeit: am 10.12. um 15 Uhr, am 12.12. um 9 Uhr,
// am Montag, 14.12., und am 16.12. um 13 Uhr.
// prettier-ignore
const ZEILEN: Zeile[] = [
  ['12.11.2026', '10:00', 'l8', '', 200716, '', 'Erschienen'],
  ['03.12.2026', '09:00', 'l4', TANER, 200716, 'Unterlagen fehlen noch', 'Erschienen'],
  ['05.12.2026', '10:00', 'l1', '', 207312, '', 'Erschienen'],
  ['05.12.2026', '10:20', 'l3', '', 206327, '', 'Nicht erschienen'],
  ['05.12.2026', '13:00', 'l10', '', 203294, 'Schreiben vom Gericht mitbringen'],
  ['09.12.2026', '09:00', 'l8', '', 206845, ''],
  ['09.12.2026', '09:30', 'l1', '', 204871, ''],
  ['09.12.2026', '11:00', 'l4', TANER, 201926, ''],
  ['09.12.2026', '12:15', 'l5', '', 'Aylin Test', 'Möchte Mitglied werden'],
  ['10.12.2026', '09:00', 'l1', '', 208417, 'Lohnzettel 2025 mitbringen'],
  ['10.12.2026', '09:00', 'l4', '', 205209, ''],
  ['10.12.2026', '09:15', 'l11', NAZLI, 207538, 'Meldezettel liegt schon vor'],
  ['10.12.2026', '10:00', 'l8', '', 208093, ''],
  ['10.12.2026', '10:00', 'l9', '', 204127, ''],
  ['10.12.2026', '10:20', 'l3', '', 'Mert Probe', ''],
  ['10.12.2026', '11:00', 'l7', '', 205764, ''],
  ['10.12.2026', '11:00', 'l2', DEFNE, 203682, ''],
  ['10.12.2026', '11:30', 'l5', '', 207312, '', 'Abgesagt'],
  ['10.12.2026', '12:00', 'l6', '', 202748, ''],
  ['10.12.2026', '12:00', 'l1', '', 206118, ''],
  ['10.12.2026', '15:00', 'l12', '', 200238, 'Kann erst am Nachmittag'],
  ['11.12.2026', '09:00', 'l2', DEFNE, 201437, ''],
  ['11.12.2026', '10:00', 'l11', '', 203015, ''],
  ['11.12.2026', '11:00', 'l5', '', 207286, ''],
  ['12.12.2026', '09:00', 'l1', '', 208641, ''],
  ['12.12.2026', '10:00', 'l3', '', 'Lale Muster', ''],
  ['12.12.2026', '10:20', 'l9', '', 205209, ''],
  ['14.12.2026', '10:00', 'l7', '', 206327, 'Kann nur am Montag'],
  ['15.12.2026', '10:00', 'l4', TANER, 200716, 'Fehlende Unterlagen mitbringen'],
  ['16.12.2026', '09:00', 'l1', '', 204871, '', 'Abgesagt'],
  ['16.12.2026', '13:00', 'l10', '', 200985, ''],
  // Stehen am Ende, weil Nachrichten auf die Nummern der Termine davor verweisen.
  ['06.10.2026', '10:00', 'l3', '', 206327, '', 'Nicht erschienen'],
  ['10.11.2026', '10:00', 'l3', '', 206327, '', 'Nicht erschienen'],
];

export const TERMINE: Termin[] = ZEILEN.map(
  ([datum, von, leistungId, beraterId, wer, notiz, status = 'Geplant'], i) => {
    const member = initialMembers.find((m) => m.num === wer);
    return {
      id: `t${i + 1}`,
      datum,
      von,
      dauer: LEISTUNGEN.find((l) => l.id === leistungId)!.dauer,
      leistungId,
      beraterId,
      berater: PERSONEN.find((p) => p.id === beraterId)?.name ?? '',
      mitgliedNr: member ? memberKey(member) : '',
      name: member ? memberName(member) : String(wer),
      telefon: '',
      notiz,
      status: status === 'Abgesagt' ? 'Abgesagt' : 'Geplant',
      anwesenheit: status === 'Geplant' || status === 'Abgesagt' ? '' : status,
    };
  },
);

/**
 * Spätere Tage sind noch nicht geplant. An der Rezeption sitzt abwechselnd jemand, der an dem Tag
 * keinen eigenen Termin hat.
 */
export const DIENSTE: Record<string, Dienst> = {
  '09.12.2026': { anwesend: [DEFNE, TANER, SELIN], rezeptionId: SELIN },
  '10.12.2026': { anwesend: [DEFNE, TANER, NAZLI, SELIN], rezeptionId: TANER },
  '11.12.2026': { anwesend: [DEFNE, NAZLI, KEREM], rezeptionId: NAZLI },
  '12.12.2026': { anwesend: [TANER, KEREM, SELIN], rezeptionId: KEREM },
  '15.12.2026': { anwesend: [DEFNE, TANER, NAZLI, KEREM], rezeptionId: DEFNE },
  '16.12.2026': { anwesend: [DEFNE, TANER, NAZLI, KEREM, SELIN], rezeptionId: SELIN },
};

const tag = (id: string, datum: string, notiz: string): Sperre => ({
  id,
  von: datum,
  bis: datum,
  zeit: null,
  grund: 'Feiertag',
  notiz,
});

export const SPERREN: Sperre[] = [
  tag('s1', '08.12.2026', 'Mariä Empfängnis'),
  {
    id: 's2',
    von: '15.12.2026',
    bis: '15.12.2026',
    zeit: { von: '11:30', bis: '13:00' },
    grund: 'Keine Termine',
    notiz: 'Teambesprechung',
  },
  tag('s3', '25.12.2026', 'Christtag'),
  tag('s4', '26.12.2026', 'Stefanitag'),
  {
    id: 's5',
    von: '29.12.2026',
    bis: '02.01.2027',
    zeit: null,
    grund: 'Betriebsurlaub',
    notiz: '',
  },
  tag('s6', '06.01.2027', 'Heilige Drei Könige'),
];
