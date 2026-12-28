/**
 * Fachliche Typen und feste Auswahllisten.
 * Die deutschen Werte (Thema, Art, Status …) bleiben intern immer gleich, übersetzt wird nur die Anzeige.
 */
export type MarkStatus = 'bezahlt' | 'teilweise' | 'offen' | 'vor-eintritt';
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
export type TerminStatus = 'Geplant' | 'Abgesagt';
/** Ob jemand zum Termin gekommen ist. */
export type Anwesenheit = 'Erschienen' | 'Nicht erschienen';
export type PayMethod = 'Bar' | 'Bankomatkarte' | 'Überweisung';
export type Geschlecht = 'weiblich' | 'männlich' | 'divers';
export type KontaktArt = 'Mobil' | 'Festnetz' | 'Arbeit' | 'E-Mail' | 'Sprache';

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
export const KONTAKT_ARTEN: KontaktArt[] = ['Mobil', 'Festnetz', 'Arbeit', 'E-Mail', 'Sprache'];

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
  id: string;
  datum: string;
  autor: string;
  text: string;
}

/** Ein Eintrag der Sperrliste, der Text ist der Grund. Aufgehobene bleiben stehen. */
export interface Sperreintrag extends Note {
  /** Beide "", solange der Eintrag gilt. */
  aufgehobenAm: string;
  aufgehobenVon: string;
}

export interface Doc {
  name: string;
  datum: string;
  /** Nur vom Server: damit lässt sich die Datei abrufen. */
  id?: string;
}

/** Die Felder der Karte „Stammdaten“, die sich dort auch bearbeiten lassen. */
export interface Stammdaten {
  titel: string;
  /** `''` ohne Angabe */
  geschlecht: Geschlecht | '';
  staatsangehoerigkeit: string;
  herkunft: string;
  adresse: string;
  mobil: string;
  festnetz: string;
  arbeit: string;
  email: string;
  sprache: string;
  /** Firmenname */
  dienstgeber: string;
  dienstgeberAdresse: string;
  dienstgeberTelefon: string;
  partner: string;
  kinder: string;
}

export interface Detail extends Stammdaten {
  beratungen: Beratung[];
  payments: Payment[];
  notes: Note[];
  docs: Doc[];
  sperrliste: Sperreintrag[];
  survey: string;
  partnerLabel: string;
  angelegtVon: string;
  /** Name und Geburtsdatum müssen noch mit der Person verglichen werden. */
  datenPruefen: boolean;
  /** Nur bei Mitgliedern bekannt, die über „Neues Mitglied“ angelegt wurden. */
  aufnahme?: Aufnahmedaten;
}

/** Was bei der Anmeldung dazukommt. */
export interface Aufnahmedaten {
  antragUnterschrieben: boolean;
}

/** Was beim Prüfen der Daten bestätigt wird. */
export type Personenangaben = Pick<Member, 'vorname' | 'nachname' | 'geburt'>;

/** Name und Geburtsdatum sind nur dabei, wenn man sie ändern darf. */
export type StammdatenAenderung = Stammdaten & Partial<Personenangaben>;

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
export interface NeuesMitglied extends Pick<
  Stammdaten,
  | 'titel'
  | 'geschlecht'
  | 'staatsangehoerigkeit'
  | 'herkunft'
  | 'dienstgeber'
  | 'dienstgeberAdresse'
  | 'dienstgeberTelefon'
> {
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
  /** null: zahlt später */
  zahlung: Payment | null;
}

/** Überschriften in der Übersicht der Leistungen, in dieser Reihenfolge. */
export const LEISTUNGSGRUPPEN = ['Jahresausgleich/ANV', 'Andere Leistungen'] as const;
export type Leistungsgruppe = (typeof LEISTUNGSGRUPPEN)[number];

/** Was der Verein anbietet. Alle Berater:innen können jede Leistung übernehmen. Termine verweisen darauf, deshalb wird nichts gelöscht, nur inaktiv gesetzt. */
export interface Leistung {
  id: string;
  name: string;
  gruppe: Leistungsgruppe;
  /** Bestimmt die Farbe im Kalender. */
  topic: Topic;
  /** Übliche Länge in Minuten, beim Termin änderbar. */
  dauer: number;
  /** Soll später auf der Website für Kund:innen buchbar sein. Im Kalender hat es noch keine Wirkung. */
  online: boolean;
  aktiv: boolean;
}

export const SPERRGRUENDE = ['Feiertag', 'Betriebsurlaub', 'Keine Termine'] as const;

/** In dieser Zeit sind keine Termine möglich. */
export interface Sperre {
  id: string;
  /** Erster und letzter Tag, bei einem einzelnen Tag gleich. */
  von: string;
  bis: string;
  /** Uhrzeiten HH:MM, an jedem Tag gleich. null heißt ganztägig. */
  zeit: { von: string; bis: string } | null;
  grund: (typeof SPERRGRUENDE)[number];
  /** Zum Beispiel der Name des Feiertags, darf leer sein. */
  notiz: string;
}
export type NeueSperre = Omit<Sperre, 'id'>;

/** Der Dienstplan eines Tages. */
export interface Tagesplan {
  datum: string;
  /** false heißt noch nichts eingetragen, dann stehen in `anwesend` alle Aktiven. */
  eingetragen: boolean;
  /** Wer da ist. Eingetragen und leer: Niemand ist da. */
  anwesend: Berater[];
  /** Wer an der Rezeption sitzt und deshalb nicht berät, eine der Anwesenden. "" = niemand. */
  rezeptionId: string;
  sperren: Sperre[];
}

/** Was für einen Tag eingetragen wird. */
export interface Dienst {
  /** Die ids der Personen. */
  anwesend: string[];
  rezeptionId: string;
}

export interface Termin {
  id: string;
  datum: string;
  /** Beginn im Format HH:MM. */
  von: string;
  /** Länge in Minuten. */
  dauer: number;
  leistungId: string;
  /** "" heißt „Allgemein“: Wer gerade frei ist, übernimmt. Das ist der Normalfall. */
  beraterId: string;
  /** Der Name dazu, nur zum Anzeigen. */
  berater: string;
  /** Schlüssel des Mitglieds, z. B. „2019-200716“, oder "" bei Personen ohne Mitgliedschaft. */
  mitgliedNr: string;
  name: string;
  /** Nur bei Personen ohne Mitgliedschaft, sonst steht die Nummer in den Stammdaten. */
  telefon: string;
  notiz: string;
  status: TerminStatus;
  /** "" = noch nichts eingetragen. Möglich ab dem Beginn und nie bei abgesagten. */
  anwesenheit: Anwesenheit | '';
}

/**
 * Ein Termin oder Mitglied in einer Nachricht. Gespeichert wird nur die id, beim Mitglied der Schlüssel
 * „2019-200716“. Name und Termin kommen beim Laden dazu und sind null, wenn es sie nicht mehr gibt.
 * Ein gelöschter Termin hat außerdem die id "".
 */
export type Verweis =
  | { art: 'termin'; id: string; termin: Termin | null }
  | { art: 'mitglied'; id: string; name: string | null };

/** Im Text steht für jeden Verweis das Zeichen VERWEIS, siehe core/nachrichten.ts. */
export interface NachrichtInhalt {
  text: string;
  verweise: Verweis[];
}

export interface Nachricht extends NachrichtInhalt {
  id: string;
  /** Die id und der Name der Person, die geschrieben hat. */
  vonId: string;
  von: string;
  datum: string;
  /** HH:MM */
  zeit: string;
}

export interface NeueNachricht {
  text: string;
  verweise: Pick<Verweis, 'art' | 'id'>[];
}

/** „alle“ gibt es genau einmal, „direkt“ einmal für je zwei Personen. */
export interface Unterhaltung {
  id: string;
  art: 'alle' | 'gruppe' | 'direkt';
  /** Nur bei Gruppen, sonst leer. */
  name: string;
  /** Alle, die mitlesen, auch man selbst. */
  personen: Berater[];
  /** Nur bei Gruppen: umbenennen und Personen entfernen. Hinzufügen dürfen alle, die dabei sind. */
  darfAendern: boolean;
  ungelesen: number;
  letzte: Nachricht | null;
}

/** Die neuesten Nachrichten, die älteste davon zuerst. `weitere`: Es gibt noch ältere. */
export interface Nachrichtenliste {
  nachrichten: Nachricht[];
  weitere: boolean;
}

/** Was sich an einer Gruppe ändern lässt. `personen` sind alle ids, auch die eigene. */
export interface GruppenAngaben {
  name: string;
  personen: string[];
}

export type NeueLeistung = Omit<Leistung, 'id'>;
export type NeuerTermin = Omit<Termin, 'id' | 'berater' | 'status' | 'anwesenheit'>;

export const ROLLEN = ['Mitarbeiter:in', 'Admin'];

/** Ein Zugang zum System, nur mit Backend. */
/** Wer wann was mit welcher Akte gemacht hat. */
export interface ProtokollEintrag {
  id: string;
  datum: string;
  /** HH:MM */
  zeit: string;
  person: string;
  aktion: string;
  /** Beide null, wenn der Eintrag zu keinem Mitglied gehört, z. B. beim Export des Protokolls. */
  year: number | null;
  num: number | null;
  /** Leer, wenn es das Mitglied nicht mehr gibt. */
  mitglied: string;
}

export interface Zugang {
  id: string;
  vorname: string;
  nachname: string;
  benutzername: string;
  rolle: string;
  aktiv: boolean;
  /** Beide freiwillig, ohne Angabe `''`. Gedacht für eine spätere Anmeldung mit Code. */
  email: string;
  telefon: string;
  /** Steht im Dienstplan und kann Termine und Beratungen übernehmen. */
  imDienstplan: boolean;
}

export type NeuerZugang = Omit<Zugang, 'id' | 'aktiv'> & { passwort: string };

/** Nur die Felder, die sich ändern sollen. */
export type ZugangAenderung = Partial<
  Pick<
    Zugang,
    | 'vorname'
    | 'nachname'
    | 'benutzername'
    | 'rolle'
    | 'aktiv'
    | 'email'
    | 'telefon'
    | 'imDienstplan'
  > & {
    passwort: string;
  }
>;

/** Eine Person des Teams. Zwei können gleich heißen, deshalb zählt immer die id. */
export interface Berater {
  id: string;
  name: string;
}

/** Alle aktiven Personen. Ohne `imDienstplan` berät jemand nicht, bekommt aber Aufgaben und Nachrichten. */
export interface Teammitglied extends Berater {
  imDienstplan: boolean;
}

/** Wer Dienste, Termine und Beratungen übernehmen kann. */
export const nurImDienstplan = (alle: Teammitglied[]): Teammitglied[] =>
  alle.filter((p) => p.imDienstplan);

export type NeueBeratung = Pick<Beratung, 'topic' | 'art' | 'note' | 'status'> & {
  beraterId: string;
};

export const memberKey = (m: { year: number; num: number }): string => `${m.year}-${m.num}`;
export const memberNr = (m: { year: number; num: number }): string => `${m.year} ${m.num}`;
/** Der Vorname kann unbekannt sein, dann steht nur der Nachname da. */
export const memberName = (m: { vorname: string; nachname: string }): string =>
  [m.vorname, m.nachname].filter(Boolean).join(' ');

/** An wen man sich wegen des Datenschutzes wendet. */
export interface Vereinsangaben {
  datenschutzPerson: string;
  datenschutzEmail: string;
}

// ---------- Aufgaben ----------

export interface Aufgabe {
  id: string;
  text: string;
  notiz: string;
  /** "" heißt für alle. */
  fuerId: string;
  fuer: string;
  /** "" heißt ohne Datum. */
  bis: string;
  /** Schlüssel und heutiger Name des Mitglieds, oder beides "". */
  mitgliedNr: string;
  mitglied: string;
  angelegtVonId: string;
  angelegtVon: string;
  angelegtAm: string;
  /** Beides "", solange die Aufgabe offen ist. */
  erledigtVon: string;
  erledigtAm: string;
}

export type NeueAufgabe = Pick<Aufgabe, 'text' | 'notiz' | 'fuerId' | 'bis' | 'mitgliedNr'>;

// ---------- Dateien ----------

export interface Ordner {
  id: string;
  name: string;
  /** "" = ganz oben. */
  oberordnerId: string;
}

export type OrdnerAngaben = Pick<Ordner, 'name' | 'oberordnerId'>;

export interface Datei {
  id: string;
  name: string;
  /** "" = ganz oben. */
  ordnerId: string;
  dateityp: string;
  /** In Byte. */
  groesse: number;
  hochgeladenVonId: string;
  hochgeladenVon: string;
  hochgeladenAm: string;
}

export type DateiAngaben = Pick<Datei, 'name' | 'ordnerId'>;

export interface GeloeschteDatei extends Datei {
  geloeschtVon: string;
  geloeschtAm: string;
  /** Der Weg von damals, z. B. „Formulare / Pension“, "" = ganz oben. */
  lagIn: string;
}
