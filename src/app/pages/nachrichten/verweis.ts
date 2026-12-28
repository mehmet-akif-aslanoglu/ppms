import { jahrVon } from '../../core/datum';
import { heute } from '../../core/heute';
import { NachrichtInhalt, Verweis } from '../../core/models';
import { teile } from '../../core/nachrichten';
import { SpracheService } from '../../i18n/sprache.service';

/** Der Schlüssel „2019-200716“ enthält schon die Mitgliedsnummer. */
const nummer = (key: string): string => key.replace('-', ' ');

/** Im laufenden Jahr „Di., 15.12.“, sonst das ganze Datum. */
export const kurzesDatum = (datum: string, sprache: SpracheService): string =>
  jahrVon(datum) === jahrVon(heute()) ? sprache.tagKurz(datum) : datum;

/**
 * „Di., 15.12., 10:00 · Erdal Kırsoy“ oder „Erdal Kırsoy · 2019 200716“. Wörterbuch-Eintrag, wenn
 * gelöscht. Ohne `sprache` mit dem ganzen Datum, z. B. zum Kopieren.
 */
export function verweisText(v: Verweis, sprache?: SpracheService): string {
  if (v.art === 'mitglied') {
    if (v.name === null) return 'Gelöschtes Mitglied';
    return `${v.name} · ${nummer(v.id)}`;
  }
  if (!v.termin) return 'Gelöschter Termin';
  const { datum, von, name } = v.termin;
  return `${sprache ? kurzesDatum(datum, sprache) : datum}, ${von} · ${name}`;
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
