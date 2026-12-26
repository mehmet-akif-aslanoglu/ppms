/** Das erfundene Team. Die ids sehen mit Absicht nicht wie Namen aus, damit Verwechslungen auffallen. */
import { Berater } from '../models';

export const BERATER = [
  'Defne Duru',
  'Taner Kumsal',
  'Nazlı Şenova',
  'Kerem Öztepe',
  'Selin Arıkol',
];

export interface Person extends Berater {
  aktiv: boolean;
}

export const PERSONEN: Person[] = BERATER.map((name, i) => ({
  id: `p${i + 1}`,
  name,
  aktiv: true,
}));

/** Nur für die Beispieldaten, dort heißen alle verschieden. */
export const personId = (name: string): string => PERSONEN.find((p) => p.name === name)!.id;
