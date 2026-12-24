import { Leistung, Termin, topicColor } from '../../core/models';

/** Name und Themenfarbe der Leistung eines Termins, für alle Kalenderansichten gleich. */
export const leistungsName = (t: Termin, leistungen: readonly Leistung[]): string =>
  leistungen.find((l) => l.id === t.leistungId)?.name ?? '';

export const leistungsFarbe = (t: Termin, leistungen: readonly Leistung[]): string =>
  topicColor(leistungen.find((l) => l.id === t.leistungId)?.topic ?? 'Sonstiges');
