import { ValidatorFn } from '@angular/forms';
import { pruefeKontakt } from '../../core/kontakte';
import { KontaktArt } from '../../core/models';
import { fehler } from '../../shared/pruefungen';

export const passwortLang: ValidatorFn = ({ value }) =>
  value.length >= 8 ? null : fehler('Mindestens 8 Zeichen');

/** Wie bei Mitgliedern, aber nur ein einziger Wert. Leer ist erlaubt. */
export const einKontakt =
  (art: KontaktArt): ValidatorFn =>
  ({ value }) => {
    // Mit Beistrich sind es mehrere Werte, dann kommt dieselbe Meldung wie bei einem falschen.
    const meldung = pruefeKontakt(art, value.includes(',') ? '?' : value);
    return meldung ? fehler(meldung) : null;
  };
