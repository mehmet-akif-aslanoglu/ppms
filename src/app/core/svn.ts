import { parseDatum } from './datum';

export const nurZiffern = (text: string): string => text.replace(/\D/g, '');

/** Was beim Abschreiben oft zwischen den Ziffern steht: Leerzeichen, Punkt, Schräg- und Bindestrich. */
const ohneTrenner = (svn: string): string => svn.replace(/[\s./-]/g, '');

const hatZehnZiffern = (svn: string): boolean => /^\d{10}$/.test(ohneTrenner(svn));

/**
 * Prüft die Sozialversicherungsnummer: Sie hat 10 Ziffern. Gibt die Fehlermeldung zurück oder null,
 * wenn alles passt. Ein leeres Feld ist erlaubt.
 */
export const pruefeSvn = (svn: string): string | null =>
  !svn.trim() || hatZehnZiffern(svn) ? null : 'SVN muss 10 Ziffern haben';

/**
 * Die letzten 6 Ziffern sind normalerweise das Geburtsdatum (TTMMJJ). Passen sie nicht, ist das nur
 * eine Warnung. Ohne vollständige SVN oder gültiges Datum gibt es nichts zu vergleichen.
 */
export function passtZumGeburtsdatum(svn: string, geburt: string): boolean {
  const datum = parseDatum(geburt);
  if (!hatZehnZiffern(svn) || !datum) return true;
  const ttmmjj =
    String(datum.getDate()).padStart(2, '0') +
    String(datum.getMonth() + 1).padStart(2, '0') +
    String(datum.getFullYear()).slice(-2);
  return nurZiffern(svn).slice(4) === ttmmjj;
}

/** „1237010180“ und „1237-010180“ werden zu „1237 010180“. Unvollständige Eingaben bleiben, wie sie sind. */
export function formatSvn(svn: string): string {
  const ziffern = ohneTrenner(svn);
  return /^\d{10}$/.test(ziffern) ? `${ziffern.slice(0, 4)} ${ziffern.slice(4)}` : svn;
}

/** Setzt beim Tippen das Leerzeichen: Nach vier Ziffern geht es mit dem Geburtsdatum weiter. */
export const leerzeichenBeimTippen = (svn: string): string =>
  // Wer es selbst tippt, hat es sonst doppelt.
  ohneTrenner(svn).replace(/^\d{4}/, '$& ');

/** Gewichte für die Prüfziffer. Sie ist selbst die 4. Ziffer und zählt nicht mit. */
const GEWICHTE = [3, 7, 9, 0, 5, 8, 4, 2, 1, 6];

/**
 * Stimmt die 4. Ziffer zu den anderen neun? Falsch ist nur eine Warnung. Ohne vollständige SVN gibt
 * es nichts zu prüfen.
 */
export function pruefzifferStimmt(svn: string): boolean {
  if (!hatZehnZiffern(svn)) return true;
  const ziffern = [...nurZiffern(svn)].map(Number);
  const summe = ziffern.reduce((bisher, ziffer, i) => bisher + ziffer * GEWICHTE[i], 0);
  return summe % 11 === ziffern[3];
}
