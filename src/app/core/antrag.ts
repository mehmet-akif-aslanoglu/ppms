import type { SatzName, Werte } from '../i18n/saetze';
import { formatBetrag } from './zahlen';
import {
  Geschlecht,
  Kontakt,
  KontaktArt,
  MemberAkte,
  NeuesMitglied,
  PayMethod,
  Payment,
  memberNr,
} from './models';

/** Alles, was auf dem gedruckten Mitgliedsantrag steht. */
export interface Antrag {
  nr: string;
  titel: string;
  vorname: string;
  nachname: string;
  geburt: string;
  svn: string;
  geschlecht: Geschlecht | null;
  staatsangehoerigkeit: string;
  adresse: string;
  telefon: string;
  email: string;
  sprache: string;
  dienstgeber: string;
  dienstgeberAdresse: string;
  dienstgeberTelefon: string;
  beitragsjahr: number;
  /** null, solange noch nichts bezahlt ist. */
  zahlung: Payment | null;
}

const SATZ_FUER_ZAHLUNGSART = {
  Bar: 'beitragBar',
  Bankomatkarte: 'beitragKarte',
  Überweisung: 'beitragUeberweisung',
} as const satisfies Record<PayMethod, string>;

export function beitragSatz({ beitragsjahr, zahlung }: Antrag): { satz: SatzName; werte: Werte } {
  if (!zahlung) return { satz: 'beitragOffen', werte: { jahr: beitragsjahr } };
  return {
    satz: SATZ_FUER_ZAHLUNGSART[zahlung.art],
    werte: { jahr: zahlung.jahr, betrag: formatBetrag(zahlung.betrag), datum: zahlung.datum },
  };
}

/** Der Antrag eines bestehenden Mitglieds, mit der ersten Zahlung beim Eintritt. */
export function antragAusAkte({ member, detail }: MemberAkte): Antrag {
  // Das älteste Datum steht unten. Vom selben Tag steht die Zahlung oben, die zuerst eingetragen wurde.
  const ersterTag = detail.payments.at(-1)?.datum;
  const ersteZahlung = detail.payments.find((p) => p.datum === ersterTag) ?? null;
  return {
    nr: memberNr(member),
    titel: detail.titel,
    vorname: member.vorname,
    nachname: member.nachname,
    geburt: member.geburt,
    svn: member.svn,
    geschlecht: detail.geschlecht || null,
    staatsangehoerigkeit: detail.staatsangehoerigkeit,
    adresse: detail.adresse,
    telefon: detail.mobil || detail.festnetz || detail.arbeit,
    email: detail.email,
    sprache: detail.sprache,
    dienstgeber: detail.dienstgeber,
    dienstgeberAdresse: detail.dienstgeberAdresse,
    dienstgeberTelefon: detail.dienstgeberTelefon,
    beitragsjahr: ersteZahlung?.jahr ?? member.year,
    zahlung: ersteZahlung,
  };
}

/** Alle Werte einer Kontaktart, bei mehreren mit Beistrich getrennt. */
export const kontaktWerte = (kontakte: Kontakt[], art: KontaktArt): string =>
  kontakte
    .filter((k) => k.art === art && k.wert.trim())
    .map((k) => k.wert.trim())
    .join(', ');

/** „Musterstraße 1/2/7, 1100 Wien“, das Land nur, wenn es nicht Österreich ist. */
export function formatAdresse(
  a: Pick<NeuesMitglied, 'strasse' | 'tuer' | 'plz' | 'ort' | 'land'>,
): string {
  const verbinde = (teile: string[], mit: string): string =>
    teile
      .map((teil) => teil.trim())
      .filter(Boolean)
      .join(mit);
  const land = a.land.trim() === 'Österreich' ? '' : a.land;
  return verbinde([verbinde([a.strasse, a.tuer], '/'), verbinde([a.plz, a.ort], ' '), land], ', ');
}
