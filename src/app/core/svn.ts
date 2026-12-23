import { parseDatum } from './datum';

export const nurZiffern = (text: string): string => text.replace(/\D/g, '');

/**
 * Prüft die Sozialversicherungsnummer: 10 Ziffern, die letzten 6 sind das Geburtsdatum (TTMMJJ).
 * Gibt die Fehlermeldung zurück oder null, wenn alles passt. Ein leeres Feld ist erlaubt.
 */
export function pruefeSvn(svn: string, geburt: string): string | null {
  if (!svn.trim()) return null;
  if (!/^\d{10}$/.test(svn.replace(/\s/g, ''))) return 'SVN muss 10 Ziffern haben';

  const datum = parseDatum(geburt);
  if (!datum) return null; // Den Fehler zeigt schon das Feld Geburtsdatum.
  const ttmmjj =
    String(datum.getDate()).padStart(2, '0') +
    String(datum.getMonth() + 1).padStart(2, '0') +
    String(datum.getFullYear()).slice(-2);
  return nurZiffern(svn).slice(4) === ttmmjj ? null : 'SVN passt nicht zum Geburtsdatum';
}

/** „1237010180“ wird zu „1237 010180“. Unvollständige Eingaben bleiben, wie sie sind. */
export function formatSvn(svn: string): string {
  const ziffern = svn.replace(/\s/g, '');
  return /^\d{10}$/.test(ziffern) ? `${ziffern.slice(0, 4)} ${ziffern.slice(4)}` : svn;
}
