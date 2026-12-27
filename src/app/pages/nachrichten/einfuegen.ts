import { NachrichtInhalt } from '../../core/models';
import { VERWEIS, teile } from '../../core/nachrichten';

/** Verweise auf Gelöschtes lehnt der Server beim Senden ab. */
export const ohneGeloeschtes = (inhalt: NachrichtInhalt): NachrichtInhalt => {
  const bleibt = teile(inhalt).filter(
    (teil) =>
      typeof teil === 'string' || (teil.art === 'termin' ? !!teil.termin : teil.name !== null),
  );
  return {
    text: bleibt.map((teil) => (typeof teil === 'string' ? teil : VERWEIS)).join(''),
    verweise: bleibt.filter((teil) => typeof teil !== 'string'),
  };
};
