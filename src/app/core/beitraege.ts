import { jahrVon } from './datum';
import { heute } from './heute';
import { MarkStatus, Member, Payment } from './models';

/**
 * Eine Mitgliedschaft gilt für ganze Kalenderjahre, egal in welchem Monat jemand eintritt. Nur wer
 * im Dezember zahlt oder eintritt, ist mit einem Beitrag für dieses und das nächste Jahr Mitglied.
 */
type Eintritt = Pick<Member, 'year' | 'seit'>;
type Beitraege = Eintritt & Pick<Member, 'marks'>;

/**
 * Der Jahresbeitrag in Euro, für alle gleich. Ändert er sich, kommt eine Zeile dazu, z. B.
 * { ab: 2028, betrag: … }. Vor der ersten Zeile ist er nicht bekannt.
 */
const BEITRAEGE = [{ ab: 2026, betrag: 59 }];

export const beitragFuer = (jahr: number): number | null =>
  BEITRAEGE.filter((b) => jahr >= b.ab).at(-1)?.betrag ?? null;

/** Was für ein Jahr noch fehlt, oder null, wenn der Beitrag nicht bekannt ist. */
export function offenerBetrag(zahlungen: Payment[], jahr: number): number | null {
  const beitrag = beitragFuer(jahr);
  if (beitrag === null) return null;
  // In Cent gerechnet, sonst bleibt durch Rundung ein winziger Rest.
  const bezahlt = zahlungen
    .filter((z) => z.jahr === jahr)
    .reduce((summe, z) => summe + Math.round(z.betrag * 100), 0);
  return Math.max(0, beitrag * 100 - bezahlt) / 100;
}

/** Die Marke für ein Jahr mit Zahlungen. Vor 2026 macht jede Zahlung das Jahr bezahlt. */
export const markeNachZahlung = (zahlungen: Payment[], jahr: number): 'bezahlt' | 'teilweise' =>
  offenerBetrag(zahlungen, jahr) ? 'teilweise' : 'bezahlt';

/** Nach einem Eintritt im Dezember dieses und das nächste Jahr, sonst keines. */
const beideJahre = ({ year, seit }: Eintritt): number[] =>
  seit.endsWith(`.12.${year}`) ? [year, year + 1] : [];

const imDezember = (datum: string, jahr: number): boolean => datum.endsWith(`.12.${jahr}`);

/**
 * Ist nach einem Eintritt im Dezember eines der beiden Jahre bezahlt, ist es auch das andere. Eine
 * Zahlung im Dezember macht auch das nächste Jahr bezahlt, sobald das eigene ganz bezahlt ist.
 */
export function mitDezember(
  m: Eintritt,
  marks: Member['marks'],
  zahlungen: Payment[],
): Member['marks'] {
  const beide = beideJahre(m);
  const dazu = beide.some((jahr) => marks[jahr] === 'bezahlt') ? beide : [];
  const danach = zahlungen
    .filter((z) => imDezember(z.datum, z.jahr) && marks[z.jahr] === 'bezahlt')
    .map((z) => z.jahr + 1);
  const bezahlt = [...dazu, ...danach].map((jahr) => [jahr, 'bezahlt' as const]);
  return { ...marks, ...Object.fromEntries(bezahlt) };
}

/** Warum ein Jahr ohne eigene Zahlung bezahlt ist. */
export const ohneZahlungText = (m: Eintritt, jahr: number): string =>
  jahr === beideJahre(m)[1] ? 'bezahlt, Eintritt im Dezember' : 'bezahlt, Zahlung im Dezember';

/** Das Jahr, das bei einer Zahlung an diesem Tag schon dabei ist, oder null. */
function mitgezahlt(m: Beitraege, datum: string): number | null {
  const jahr = jahrVon(datum);
  return imDezember(datum, jahr) && jahr >= m.year && markeFuer(m, jahr) !== 'bezahlt'
    ? jahr + 1
    : null;
}

/** Ein Beitragsjahr zum Auswählen: „2026“, oder „2026/2027“, wenn der Beitrag für beide zählt. */
export const jahrText = (m: Beitraege, jahr: number, datum = heute()): string =>
  jahr === beideJahre(m)[0] || jahr + 1 === mitgezahlt(m, datum)
    ? `${jahr}/${jahr + 1}`
    : String(jahr);

/** Beitragsmarke für ein Jahr. Fehlt ein Eintrag, ist es offen oder liegt vor dem Eintritt. */
export const markeFuer = (m: Beitraege, jahr: number): MarkStatus =>
  m.marks[jahr] ?? (jahr < m.year ? 'vor-eintritt' : 'offen');

const jahreVonBis = (von: number, bis: number): number[] =>
  Array.from({ length: bis - von + 1 }, (_, i) => von + i);

/** Davor gibt es keine vollständigen Angaben zu Zahlungen. */
export const ERSTES_JAHR = 2020;

/**
 * Alle Jahre mit Zahlung, dazu alle seit dem Eintritt, frühestens ab ERSTES_JAHR, bis heuer oder
 * weiter, wenn schon im Voraus gezahlt wurde.
 */
export function beitragsjahre(m: Beitraege): number[] {
  const mitZahlung = Object.keys(m.marks)
    .map(Number)
    .filter((jahr) => m.marks[jahr] === 'bezahlt' || m.marks[jahr] === 'teilweise');
  const seitEintritt = jahreVonBis(
    Math.max(m.year, ERSTES_JAHR),
    Math.max(jahrVon(heute()), ...mitZahlung),
  );
  return [...new Set([...mitZahlung, ...seitEintritt])].sort((a, b) => a - b);
}

export const offeneJahre = (m: Beitraege): number[] =>
  beitragsjahre(m).filter((jahr) => markeFuer(m, jahr) === 'offen');

/**
 * Für welche Jahre man zahlen kann: alle, die nicht ganz bezahlt sind, und das nächste im Voraus.
 * Ist ein Jahr im Voraus erst teilweise bezahlt, kommt noch kein weiteres dazu. Nach einem Eintritt
 * im Dezember fehlt das Jahr danach, es ist schon dabei. Ebenso bei einer Zahlung im Dezember,
 * solange deren Jahr nicht bezahlt ist.
 */
export function zahlbareJahre(m: Beitraege, datum = heute()): number[] {
  const jahre = beitragsjahre(m);
  const letztes = jahre.at(-1)!;
  const offen = jahre.filter((jahr) => markeFuer(m, jahr) !== 'bezahlt');
  const angezahlt = letztes > jahrVon(heute()) && markeFuer(m, letztes) !== 'bezahlt';
  const schonDabei = [beideJahre(m)[1], mitgezahlt(m, datum)];
  return (angezahlt ? offen : [...offen, letztes + 1]).filter((jahr) => !schonDabei.includes(jahr));
}

/** Die letzten vier Jahre für die kleinen Marken in der Mitgliederliste. */
export const letzteVierJahre = (): number[] => {
  const jahr = jahrVon(heute());
  return jahreVonBis(jahr - 3, jahr);
};
