/** Hilfen für Datumswerte im Format TT.MM.JJJJ. */

const zweistellig = (n: number): string => String(n).padStart(2, '0');

export const formatDatum = (d: Date): string =>
  `${zweistellig(d.getDate())}.${zweistellig(d.getMonth() + 1)}.${d.getFullYear()}`;

/**
 * Versteht auch „1.3.1980“ und „01031980“. Gibt null zurück, wenn es das Datum nicht gibt.
 * Ein Jahr vor 1900 ist ein Tippfehler, der Server lehnt es ab.
 */
export function parseDatum(text: string): Date | null {
  const teile =
    /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text.trim()) ??
    /^(\d{2})(\d{2})(\d{4})$/.exec(text.trim());
  if (!teile) return null;
  const [tag, monat, jahr] = teile.slice(1).map(Number);
  const datum = new Date(jahr, monat - 1, tag);
  const gibtEs =
    datum.getFullYear() === jahr && datum.getMonth() === monat - 1 && datum.getDate() === tag;
  return gibtEs && jahr >= 1900 ? datum : null;
}

/** Setzt beim Tippen die Punkte: Nach zwei Ziffern geht es mit dem Monat weiter, dann mit dem Jahr. */
export const punkteBeimTippen = (text: string): string =>
  text
    .replace(/\.{2,}/g, '.') // Wer den Punkt selbst tippt, hat ihn sonst doppelt.
    .replace(/^(\d{2})(?!\.)/, '$1.')
    .replace(/^(\d{1,2}\.\d{2})(?!\.)/, '$1.');

export const jahrVon = (datum: string): number => Number(datum.slice(-4));

/** Macht Datumswerte vergleichbar: „03.12.2026“ wird zu „20261204“. */
export const sortierwert = (datum: string): string => datum.split('.').reverse().join('');

export const liegtZwischen = (datum: string, von: string, bis: string): boolean =>
  sortierwert(datum) >= sortierwert(von) && sortierwert(datum) <= sortierwert(bis);

/** Derselbe Tag im nächsten Jahr, nach dem 29.02. der 28.02. Der Server rechnet genauso. */
export function einJahrSpaeter(datum: string): string {
  const spaeter = datum.slice(0, 6) + (jahrVon(datum) + 1);
  return parseDatum(spaeter) ? spaeter : spaeter.replace('29.02.', '28.02.');
}

/** Volle Jahre zwischen zwei Tagen, für Alter und Mitgliedsdauer. */
export function volleJahre(von: string, bis: string): number {
  const jahre = jahrVon(bis) - jahrVon(von);
  const jahrestagWarSchon = sortierwert(bis).slice(4) >= sortierwert(von).slice(4);
  return jahrestagWarSchon ? jahre : jahre - 1;
}
