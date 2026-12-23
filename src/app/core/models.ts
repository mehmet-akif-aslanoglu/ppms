/**
 * Fachliche Typen und feste Auswahllisten.
 * Die deutschen Werte (Thema, Art, Status …) bleiben intern immer gleich, übersetzt wird nur die Anzeige.
 */
export type MarkStatus = 'bezahlt' | 'offen' | 'vor-eintritt';
export type MemberStatus = 'Aktiv' | 'Passiv';
export type CaseStatus = 'In Bearbeitung' | 'Abgeschlossen';
export type Topic =
  | 'Steuerausgleich'
  | 'Pension'
  | 'Sozialrecht'
  | 'Arbeitsrecht'
  | 'Mietrecht'
  | 'Konsumentenschutz'
  | 'Sonstiges';
export type Art =
  | 'Formular ausfüllen'
  | 'Schreiben verfassen'
  | 'Weiterverfolgung'
  | 'Sonstige Beratung'
  | 'Gegenäußerung';
export type PayMethod = 'Bar' | 'Bankomatkarte' | 'Überweisung';
export type Geschlecht = 'weiblich' | 'männlich' | 'divers';
export type KontaktArt = 'Mobil' | 'Festnetz' | 'Arbeit' | 'E-Mail' | 'Sprache' | 'Arbeitgeber';

/** Die Farben stehen als CSS-Variablen in styles.css. */
export const TOPICS: { name: Topic; color: string }[] = [
  { name: 'Steuerausgleich', color: 'var(--topic-tax)' },
  { name: 'Pension', color: 'var(--topic-pension)' },
  { name: 'Sozialrecht', color: 'var(--topic-social)' },
  { name: 'Arbeitsrecht', color: 'var(--topic-labor)' },
  { name: 'Mietrecht', color: 'var(--topic-rent)' },
  { name: 'Konsumentenschutz', color: 'var(--topic-consumer)' },
  { name: 'Sonstiges', color: 'var(--topic-other)' },
];
export const topicColor = (topic: Topic): string =>
  TOPICS.find((x) => x.name === topic)?.color ?? 'var(--topic-other)';

export const ARTEN: Art[] = [
  'Formular ausfüllen',
  'Schreiben verfassen',
  'Weiterverfolgung',
  'Sonstige Beratung',
  'Gegenäußerung',
];
export const CASE_STATUS: CaseStatus[] = ['In Bearbeitung', 'Abgeschlossen'];
export const BERATER = [
  'Defne Duru',
  'Taner Kumsal',
  'Nazlı Şenova',
  'Kerem Öztepe',
  'Selin Arıkol',
];
export const PAY_METHODS: PayMethod[] = ['Bar', 'Bankomatkarte', 'Überweisung'];
export const SOURCES = [
  'Familie',
  'Freundeskreis',
  'Arbeitskolleg:innen',
  'Social Media',
  'Internet',
  'Sonstiges',
];
export const GESCHLECHTER: Geschlecht[] = ['weiblich', 'männlich', 'divers'];
export const KONTAKT_ARTEN: KontaktArt[] = [
  'Mobil',
  'Festnetz',
  'Arbeit',
  'E-Mail',
  'Sprache',
  'Arbeitgeber',
];

/** Alle Datumswerte haben das Format TT.MM.JJJJ. */
export interface Member {
  year: number;
  num: number;
  vorname: string;
  nachname: string;
  geburt: string;
  svn: string;
  plz: string;
  ort: string;
  marks: Record<number, MarkStatus>;
  status: MemberStatus;
  seit: string;
}

export interface Beratung {
  id: string;
  datum: string;
  topic: Topic;
  art: Art;
  note: string;
  berater: string;
  status: CaseStatus;
  attachment: boolean;
}

export interface Payment {
  jahr: number;
  datum: string;
  betrag: number;
  art: PayMethod;
}

export interface Note {
  datum: string;
  autor: string;
  text: string;
}

export interface Doc {
  name: string;
  datum: string;
}

/** Die Felder der Karte „Stammdaten“, die sich dort auch bearbeiten lassen. */
export interface Stammdaten {
  adresse: string;
  mobil: string;
  festnetz: string;
  arbeit: string;
  email: string;
  sprache: string;
  arbeitgeber: string;
  partner: string;
  kinder: string;
}

export interface Detail extends Stammdaten {
  beratungen: Beratung[];
  payments: Payment[];
  notes: Note[];
  docs: Doc[];
  sperrliste: Note[];
  survey: string;
  partnerLabel: string;
  angelegtVon: string;
  /** Nur bei Mitgliedern bekannt, die über „Neues Mitglied“ angelegt wurden. */
  aufnahme?: Aufnahmedaten;
}

/** Zusätzliche Angaben aus dem Formular „Neues Mitglied“. */
export interface Aufnahmedaten {
  titel: string;
  geschlecht: Geschlecht;
  staatsangehoerigkeit: string;
  herkunft: string;
  antragUnterschrieben: boolean;
}

/** Ein Mitglied mit allen Einzelheiten, so wie es die Detailseite braucht. */
export interface MemberAkte {
  member: Member;
  detail: Detail;
}

export interface Kontakt {
  art: KontaktArt;
  wert: string;
}

/** Was das Formular „Neues Mitglied“ an den MemberService übergibt. */
export interface NeuesMitglied extends Aufnahmedaten {
  vorname: string;
  nachname: string;
  geburt: string;
  svn: string;
  strasse: string;
  tuer: string;
  plz: string;
  ort: string;
  land: string;
  kontakte: Kontakt[];
  quelle: string;
  zahlung: Payment;
  antragDatei: File | null;
}

export type NeueBeratung = Pick<Beratung, 'topic' | 'art' | 'note' | 'berater' | 'status'>;

export const memberKey = (m: { year: number; num: number }): string => `${m.year}-${m.num}`;
export const memberNr = (m: { year: number; num: number }): string => `${m.year} ${m.num}`;
export const memberName = (m: { vorname: string; nachname: string }): string =>
  `${m.vorname} ${m.nachname}`;
