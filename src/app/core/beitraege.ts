import { jahrVon } from './datum';
import { heute } from './heute';
import { MarkStatus, Member } from './models';

/** Beitragsmarke für ein Jahr. Fehlt ein Eintrag, ist das Jahr offen. */
export const markeFuer = (m: Member, jahr: number): MarkStatus =>
  jahr < m.year ? 'vor-eintritt' : (m.marks[jahr] ?? 'offen');

const jahreVonBis = (von: number, bis: number): number[] =>
  Array.from({ length: bis - von + 1 }, (_, i) => von + i);

/** Alle Jahre seit dem Eintritt bis heuer, oder weiter, wenn schon im Voraus bezahlt wurde. */
export function beitragsjahre(m: Member): number[] {
  const bezahlt = Object.keys(m.marks)
    .map(Number)
    .filter((jahr) => m.marks[jahr] === 'bezahlt');
  return jahreVonBis(m.year, Math.max(jahrVon(heute()), ...bezahlt));
}

export const offeneJahre = (m: Member): number[] =>
  beitragsjahre(m).filter((jahr) => markeFuer(m, jahr) === 'offen');

/** Für welche Jahre man zahlen kann: zuerst alle offenen, danach das nächste im Voraus. */
export const zahlbareJahre = (m: Member): number[] => [
  ...offeneJahre(m),
  beitragsjahre(m).at(-1)! + 1,
];

/** Die letzten vier Jahre für die kleinen Marken in der Mitgliederliste. */
export const letzteVierJahre = (): number[] => {
  const jahr = jahrVon(heute());
  return jahreVonBis(jahr - 3, jahr);
};
