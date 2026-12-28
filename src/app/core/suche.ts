import { formatDatum, parseDatum } from './datum';
import { Member, memberName } from './models';
import { nurZiffern } from './svn';

export interface MemberFilter {
  vorname: string;
  nachname: string;
  svn: string;
  nr: string;
}

export type Sortierfeld = 'nr' | 'nachname' | 'vorname' | 'geburt' | 'ort' | 'status';

/** Wie die Mitgliederliste sortiert ist. Bei der Nummer zählt zuerst das Jahr. */
export interface Sortierung {
  feld: Sortierfeld;
  absteigend: boolean;
}

/** Die übliche Reihenfolge, die neueste Nummer zuerst. */
export const NEUESTE_NUMMER: Sortierung = { feld: 'nr', absteigend: true };

/** Kleinschreibung nach türkischen Regeln: İ wird zu i und I wird zu ı. */
export const klein = (text: string): string => text.normalize('NFC').toLocaleLowerCase('tr');

/** Wie klein(), aber ohne türkische Sonderzeichen: „kirdal“ findet dann auch „Kırdal“. */
export const einfach = (text: string): string =>
  klein(text).replaceAll('ı', 'i').normalize('NFD').replace(/\p{M}/gu, '');

const nameEnthaelt = (name: string, suche: string): boolean =>
  einfach(name).includes(einfach(suche.trim()));

/** Bei SVN und Mitgliedsnummer zählen nur die Ziffern, Leerzeichen sind egal. */
function zifferEnthaelt(nummer: string, suche: string): boolean {
  if (!suche.trim()) return true;
  const ziffern = nurZiffern(suche);
  return ziffern !== '' && nurZiffern(nummer).includes(ziffern);
}

/** Für die Mitgliederliste: Alle ausgefüllten Filter müssen passen, Teiltreffer genügen. */
export const passtZuFilter = (m: Member, filter: MemberFilter): boolean =>
  nameEnthaelt(m.vorname, filter.vorname) &&
  nameEnthaelt(m.nachname, filter.nachname) &&
  zifferEnthaelt(m.svn, filter.svn) &&
  zifferEnthaelt(`${m.year}${m.num}`, filter.nr);

/** Für die Suche mit Strg+K: ein Feld für Name, SVN oder Mitgliedsnummer. */
export function passtZurSuche(m: Member, eingabe: string): boolean {
  const woerter = eingabe.split(/\s+/).filter((wort) => /\p{L}/u.test(wort));
  const ziffern = nurZiffern(eingabe);
  return (
    woerter.every((wort) => einfach(memberName(m)).includes(einfach(wort))) &&
    (zifferEnthaelt(m.svn, ziffern) || zifferEnthaelt(`${m.year}${m.num}`, ziffern))
  );
}

/** Ein ganzes Datum wie „23.05.1974“ wird zu „230574“, so steht es in der SVN. */
export const geburtsdatumWieSvn = (eingabe: string): string =>
  eingabe.replace(/\b\d{1,2}[./-]\d{1,2}[./-]\d{4}\b/, (text) => {
    const datum = parseDatum(text);
    return datum ? formatDatum(datum).replace(/^(..).(..)...(..)$/, '$1$2$3') : text;
  });

/** Teilt einen Namen rund um den Treffer, damit er sich hervorheben lässt. */
export function teileTreffer(
  name: string,
  suche: string,
): { vor: string; treffer: string; nach: string } {
  const gesucht = einfach(suche.trim());
  const start = gesucht ? einfach(name).indexOf(gesucht) : -1;
  if (start < 0) return { vor: name, treffer: '', nach: '' };
  const ende = start + gesucht.length;
  return { vor: name.slice(0, start), treffer: name.slice(start, ende), nach: name.slice(ende) };
}
