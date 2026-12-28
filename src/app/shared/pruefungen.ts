import { AbstractControl, FormControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { tap } from 'rxjs';
import { formatDatum, gibtEsNicht, parseDatum, sortierwert } from '../core/datum';
import { heute } from '../core/heute';
import { pruefeKontakt } from '../core/kontakte';
import { KontaktArt } from '../core/models';
import { pruefeSvn } from '../core/svn';
import { formatBetrag, parseBetrag } from '../core/zahlen';
import { Text } from '../i18n/sprache.service';

/** Alle Prüfungen melden ihren Fehler als fertigen Text, den <app-textfeld> direkt am Feld zeigt. */
export const fehler = (meldung: Text): ValidationErrors => ({ meldung });

export const pflicht: ValidatorFn = ({ value }) =>
  String(value ?? '').trim() ? null : fehler('Bitte ausfüllen');

export const datumGueltig: ValidatorFn = ({ value }) => {
  if (parseDatum(value)) return null;
  return fehler(gibtEsNicht(value) ? 'Diesen Tag gibt es nicht' : 'Bitte als TT.MM.JJJJ eingeben');
};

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

/** Der Code aus der E-Mail. */
export const codeGueltig: ValidatorFn = ({ value }) =>
  /^\d{6}$/.test(value) ? null : fehler('Bitte die 6 Ziffern eingeben');

/** Beim Einfügen aus der E-Mail kommen oft Leerzeichen mit. */
export const ohneLeerzeichen = (control: FormControl<string>) =>
  control.valueChanges.pipe(
    tap((wert) => {
      const sauber = wert.replace(/\s/g, '');
      if (sauber !== wert) control.setValue(sauber);
    }),
  );

export const svnGueltig: ValidatorFn = ({ value }) => {
  const meldung = pruefeSvn(value);
  return meldung ? fehler(meldung) : null;
};

/** Für ein Feld mit fester Kontaktart. Ein alter, unveränderter Wert hält nichts auf. */
export const kontaktGueltig =
  (art: KontaktArt, alt = ''): ValidatorFn =>
  ({ value }) => {
    const meldung = value === alt ? null : pruefeKontakt(art, value);
    return meldung ? fehler(meldung) : null;
  };

/** Für eine Zeile aus Kontaktart und Wert. */
export const kontaktZeileGueltig: ValidatorFn = ({ value }) => {
  const meldung = pruefeKontakt(value.art, value.wert);
  return meldung ? fehler(meldung) : null;
};

/** Höchstens so viel, wie für das Jahr im Feld „jahr“ desselben Formulars noch offen ist. */
export const hoechstensOffen =
  (offen: (jahr: number) => number | null): ValidatorFn =>
  (control: AbstractControl) => {
    const betrag = parseBetrag(control.value);
    const jahr = control.parent?.get('jahr')?.value;
    const rest = jahr ? offen(jahr) : null;
    return betrag !== null && rest !== null && betrag > rest
      ? fehler({ satz: 'hoechstensOffen', werte: { betrag: formatBetrag(rest) } })
      : null;
  };

const MAX_BYTES = 10 * 1024 * 1024;

/** Was sich als unterschriebener Antrag hochladen lässt. */
export const ANTRAG_DATEIEN = 'application/pdf,image/*,.heic,.heif';

/** Die Fehlermeldung zur gewählten Datei oder '', wenn sie passt. */
export function pruefeAntragDatei({ name, type, size }: File): string {
  // Windows kennt den Typ von iPhone-Fotos nicht, da zählt die Endung.
  const heic = /\.hei[cf]$/i.test(name);
  if (type !== 'application/pdf' && !type.startsWith('image/') && !heic) {
    return 'Nur PDF oder Foto möglich';
  }
  return size > MAX_BYTES ? 'Die Datei ist größer als 10 MB' : '';
}
