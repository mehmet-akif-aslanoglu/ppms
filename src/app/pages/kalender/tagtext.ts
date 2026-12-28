import { jahrVon } from '../../core/datum';
import { heute } from '../../core/heute';
import { SpracheService } from '../../i18n/sprache.service';

/** „Do., 10.12.“ oder in einem anderen Jahr „Do., 14.01.2027“. */
export function tagText(sprache: SpracheService, datum: string): string {
  if (jahrVon(datum) === jahrVon(heute())) return sprache.tagKurz(datum);
  const wochentag = sprache.wochentag(datum, 'short');
  return sprache.sprache() === 'tr' ? `${datum} ${wochentag}` : `${wochentag}, ${datum}`;
}
