import { Injectable, effect, inject } from '@angular/core';
import { NeuerTermin, Termin } from '../../core/models';
import { AuthService } from '../../core/services';

export interface TerminStand {
  /** Wer es eingegeben hat. */
  von: string;
  /** Der Termin, der bearbeitet wurde. Fehlt bei einem neuen. */
  termin?: Termin;
  /** Was beim Öffnen schon feststand. */
  vorgabe: Partial<NeuerTermin>;
  eingaben: NeuerTermin;
  /** Beim Anlegen kam keine Antwort. Vielleicht ist der Termin trotzdem gespeichert. */
  ohneAntwort: boolean;
}

/**
 * Die Eingaben eines Termin-Fensters, das ohne „Speichern“ oder „Abbrechen“ zuging. Nur im Speicher,
 * denn es sind Namen und Telefonnummern: nie in localStorage, sessionStorage oder einer Adresse.
 */
@Injectable({ providedIn: 'root' })
export class TerminEntwurf {
  wert: TerminStand | null = null;

  constructor() {
    const sitzung = inject(AuthService).sitzung;
    // Die nächste Person am selben Gerät darf die Eingaben nicht sehen.
    effect(() => {
      if (!sitzung()) this.wert = null;
    });
  }
}

/** Gehören die Eingaben zu dem, was gerade geöffnet wird? */
export function passtZu(
  stand: TerminStand | null,
  person: string | undefined,
  { termin, vorgabe }: { termin?: Termin; vorgabe?: Partial<NeuerTermin> },
): boolean {
  if (!stand || stand.von !== person || stand.termin?.id !== termin?.id) return false;
  // Hat inzwischen jemand den Termin geändert, würden die alten Eingaben das überschreiben.
  if (termin) return JSON.stringify(termin) === JSON.stringify(stand.termin);
  // In der Akte eines anderen Mitglieds haben sie nichts verloren.
  return !vorgabe?.mitgliedNr || vorgabe.mitgliedNr === stand.eingaben.mitgliedNr;
}

/** Die alten Eingaben. Wurde jetzt eine andere Zeit oder ein anderer Tag angeklickt, gilt das Neue. */
export function fuelleAus(
  { eingaben, vorgabe: alt }: TerminStand,
  neu: Partial<NeuerTermin> = {},
): NeuerTermin {
  const { datum, von, beraterId = '' } = neu;
  if (datum && von) {
    const gleich = datum === alt.datum && von === alt.von && beraterId === (alt.beraterId ?? '');
    return gleich ? eingaben : { ...eingaben, datum, von, beraterId };
  }
  return datum && datum !== alt.datum ? { ...eingaben, datum } : eingaben;
}
