import { NachrichtInhalt, Verweis } from '../../core/models';
import { teile } from '../../core/nachrichten';

/** Der Schlüssel „2019-200716“ enthält schon die Mitgliedsnummer. */
const nummer = (key: string): string => key.replace('-', ' ');

/** „15.12.2026, 10:00 · Erdal Kırsoy“ oder „Erdal Kırsoy · 2019 200716“. Wörterbuch-Eintrag, wenn gelöscht. */
export function verweisText(v: Verweis): string {
  if (v.art === 'mitglied') {
    if (v.name === null) return 'Gelöschtes Mitglied';
    return v.name ? `${v.name} · ${nummer(v.id)}` : nummer(v.id);
  }
  return v.termin ? `${v.termin.datum}, ${v.termin.von} · ${v.termin.name}` : 'Gelöschter Termin';
}

/** Kurz für die Liste der Unterhaltungen: nur, wer gemeint ist. */
const verweisKurz = (v: Verweis): string =>
  (v.art === 'mitglied' ? v.name : v.termin?.name) || verweisText(v);

/** Die ganze Nachricht in einer Zeile. */
export const auszug = (inhalt: NachrichtInhalt, t: (text: string) => string): string =>
  teile(inhalt)
    .map((teil) => (typeof teil === 'string' ? teil : t(verweisKurz(teil))))
    .join('')
    .replace(/\s+/g, ' ');
