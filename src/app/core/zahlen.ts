/** Zahlen und Beträge sehen auf Deutsch und Türkisch gleich aus: 8.742 und 20,00 €. */

const ganz = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const cent = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Geschütztes Leerzeichen, damit das €-Zeichen nie allein in der nächsten Zeile steht. */
const EURO = '\u00a0€';

export const formatZahl = (n: number): string => ganz.format(n);
export const formatBetrag = (n: number): string => cent.format(n) + EURO;
/** Ohne €-Zeichen, so wie der Betrag in einem Eingabefeld steht. */
export const formatBetragFeld = (n: number): string => cent.format(n);
export const formatGanzeEuro = (n: number): string => ganz.format(n) + EURO;

/**
 * Liest „20“, „20,5“, „20.50“ oder „1.020,00“. Gibt null zurück, wenn es kein Betrag über 0 und unter einer
 * Million ist, mehr nimmt auch der Server nicht an.
 */
export function parseBetrag(text: string): number | null {
  const sauber = text
    .replace('€', '')
    .trim()
    // Ein Punkt vor genau zwei Ziffern ist als Komma gemeint.
    .replace(/^(\d+)\.(\d{2})$/, '$1,$2');
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(sauber)) return null;
  const betrag = Number(sauber.replaceAll('.', '').replace(',', '.'));
  return betrag > 0 && betrag < 1_000_000 ? betrag : null;
}
