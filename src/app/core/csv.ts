/**
 * Excel führt Zellen aus, die mit = + - oder @ beginnen.
 * Ein vorangestelltes ' macht daraus harmlosen Text.
 */
export function csvZelle(wert: string): string {
  const sicher = /^[=+\-@]/.test(wert) ? `'${wert}` : wert;
  return /[;"\r\n]/.test(sicher) ? `"${sicher.replaceAll('"', '""')}"` : sicher;
}

/** Semikolon als Trennzeichen und BOM am Anfang, damit Excel Umlaute richtig öffnet. */
export const csvText = (zeilen: string[][]): string =>
  '\uFEFF' + zeilen.map((zeile) => zeile.map(csvZelle).join(';') + '\r\n').join('');
