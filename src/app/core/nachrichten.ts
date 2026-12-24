/** Regeln für Nachrichten, ohne Oberfläche: Verweise im Text, Auswahl mit / und \, Länge und Löschfrist. */
import { sortierwert, volleJahre } from './datum';
import { heute, jetzt } from './heute';
import { NachrichtInhalt, Termin, Verweis } from './models';
import { einfach } from './suche';

/** Steht im Text überall dort, wo ein Verweis ist. Der erste Platzhalter gehört zu verweise[0] usw. */
export const VERWEIS = '\uFFFC';
export const LEER: NachrichtInhalt = { text: '', verweise: [] };
/** Ein Verweis zählt als ein Zeichen. */
export const MAX_ZEICHEN = 4000;
export const MAX_GRUPPENNAME = 40;

export const zuLang = (inhalt: NachrichtInhalt): boolean => [...inhalt.text].length > MAX_ZEICHEN;

/** Nachrichten werden nach einem Jahr gelöscht. */
export const istAbgelaufen = (datum: string): boolean => volleJahre(datum, heute()) >= 1;

/** Zerlegt eine Nachricht in Textstücke und Verweise, in der Reihenfolge der Anzeige. */
export const teile = ({ text, verweise }: NachrichtInhalt): (string | Verweis)[] =>
  text
    .split(VERWEIS)
    .flatMap((stueck, i) => (i ? [verweise[i - 1], stueck] : [stueck]))
    .filter((teil) => teil !== '');

/** Ersetzt den Text zwischen zwei Stellen, samt den Verweisen darin. */
export function ersetze(
  alt: NachrichtInhalt,
  von: number,
  bis: number,
  neu: NachrichtInhalt,
): NachrichtInhalt {
  const davor = anzahlVerweise(alt.text.slice(0, von));
  const darin = anzahlVerweise(alt.text.slice(von, bis));
  return {
    text: alt.text.slice(0, von) + neu.text + alt.text.slice(bis),
    verweise: [
      ...alt.verweise.slice(0, davor),
      ...neu.verweise,
      ...alt.verweise.slice(davor + darin),
    ],
  };
}

export const ausschnitt = (inhalt: NachrichtInhalt, von: number, bis: number): NachrichtInhalt => {
  const davor = anzahlVerweise(inhalt.text.slice(0, von));
  const text = inhalt.text.slice(von, bis);
  return { text, verweise: inhalt.verweise.slice(davor, davor + anzahlVerweise(text)) };
};

const anzahlVerweise = (text: string): number => text.split(VERWEIS).length - 1;

export interface Ausloeser {
  art: Verweis['art'];
  suche: string;
  /** Die Stelle von / oder \ im Text. */
  von: number;
}

/**
 * Sucht / oder \ vor dem Cursor. Beides zählt nur am Anfang eines Wortes,
 * also nicht in „und/oder“, „24/7“ oder „10/12“.
 */
export function ausloeser(vorDemCursor: string): Ausloeser | null {
  const fund = /(?:^|\s)([/\\])((?!\s)[^\n/\\\uFFFC]{0,40})$/.exec(vorDemCursor);
  if (!fund) return null;
  const [, zeichen, suche] = fund;
  return {
    art: zeichen === '/' ? 'termin' : 'mitglied',
    suche,
    von: vorDemCursor.length - suche.length - 1,
  };
}

/** Alle Wörter der Suche kommen vor, egal in welcher Reihenfolge. */
export const enthaeltWoerter = (text: string, suche: string): boolean => {
  const einfacherText = einfach(text);
  return einfach(suche)
    .split(/\s+/)
    .every((wort) => einfacherText.includes(wort));
};

/** Zuerst die kommenden Termine, der nächste ganz oben, danach die vergangenen. */
export function naechsteZuerst(termine: readonly Termin[]): Termin[] {
  const wert = (t: Pick<Termin, 'datum' | 'von'>) => sortierwert(t.datum) + t.von;
  const nun = wert({ datum: heute(), von: jetzt() });
  const sortiert = [...termine].sort((a, b) => wert(a).localeCompare(wert(b)));
  return [
    ...sortiert.filter((t) => wert(t) >= nun),
    ...sortiert.filter((t) => wert(t) < nun).reverse(),
  ];
}
