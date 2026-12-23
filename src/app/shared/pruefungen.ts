import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { formatDatum, parseDatum, sortierwert } from '../core/datum';
import { heute } from '../core/heute';
import { pruefeSvn } from '../core/svn';
import { parseBetrag } from '../core/zahlen';
import { Text } from '../i18n/sprache.service';

/** Alle Prüfungen melden ihren Fehler als fertigen Text, den <app-textfeld> direkt am Feld zeigt. */
export const fehler = (meldung: Text): ValidationErrors => ({ meldung });

export const pflicht: ValidatorFn = ({ value }) =>
  String(value ?? '').trim() ? null : fehler('Bitte ausfüllen');

export const datumGueltig: ValidatorFn = ({ value }) =>
  parseDatum(value) ? null : fehler('Bitte als TT.MM.JJJJ eingeben, z. B. 23.05.1974');

/** Gültiges Datum, das nicht in der Zukunft liegt. */
export const datumBisHeute: ValidatorFn = (control) => {
  const datum = parseDatum(control.value);
  if (!datum) return datumGueltig(control);
  return sortierwert(formatDatum(datum)) > sortierwert(heute())
    ? fehler({ satz: 'nichtNach', werte: { datum: heute() } })
    : null;
};

export const betragGueltig: ValidatorFn = ({ value }) =>
  parseBetrag(value) === null ? fehler('Bitte einen Betrag eingeben, z. B. 20,00') : null;

/** Vergleicht die SVN mit dem Feld „geburt“ im selben Formular. */
export const svnPasst: ValidatorFn = (control: AbstractControl) => {
  const meldung = pruefeSvn(control.value, control.parent?.get('geburt')?.value ?? '');
  return meldung ? fehler(meldung) : null;
};
