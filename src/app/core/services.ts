import { Signal } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Art,
  Aufgabe,
  Datei,
  DateiAngaben,
  Dienst,
  GeloeschteDatei,
  GruppenAngaben,
  Ordner,
  OrdnerAngaben,
  Leistung,
  Member,
  MemberAkte,
  MemberStatus,
  NeueAufgabe,
  NeueBeratung,
  Nachricht,
  Nachrichtenliste,
  NeueLeistung,
  NeueNachricht,
  Personenangaben,
  NeueSperre,
  NeuerZugang,
  Anwesenheit,
  NeuerTermin,
  Note,
  NeuesMitglied,
  Payment,
  ProtokollEintrag,
  StammdatenAenderung,
  Sperre,
  Tagesplan,
  Teammitglied,
  Termin,
  Topic,
  Unterhaltung,
  Vereinsangaben,
  Zugang,
  ZugangAenderung,
} from './models';
import { MemberFilter, Sortierung } from './suche';

/**
 * Die Schnittstelle zwischen Oberfläche und Daten. Komponenten kennen nur diese Klassen.
 * Welche Umsetzung dahinter steckt, entscheidet allein core/dienste.ts:
 * in der Demo die Beispieldaten im Speicher (core/mock), im Build „backend“ HTTP-Aufrufe an
 * FastAPI (core/http).
 *
 * Jedes Observable liefert wie HttpClient genau einen Wert und ist dann fertig.
 * Nach dem Speichern kommt die aktualisierte Akte zurück.
 * Schlägt ein HTTP-Aufruf fehl, zeigt core/http die Meldung und das Observable endet ohne Wert.
 */

export interface Sitzung {
  /** Die angemeldete Person, passt zu Berater.id. */
  id: string;
  name: string;
  rolle: string;
  /** Zum Beispiel „mitglied_loeschen“. Damit werden nur Knöpfe ausgeblendet, geprüft wird am Server. */
  rechte: string[];
}

/** Der Server will zuerst den Code, den er per E-Mail geschickt hat. */
export interface CodeNoetig {
  /** Geheim, nur im Speicher behalten. */
  vorgang: string;
  /** Wohin der Code ging, verkürzt: „d…@example.com“. */
  an: string;
}

export type Anmeldung = 'angemeldet' | 'falsch' | CodeNoetig;

export abstract class AuthService {
  /** Wer gerade angemeldet ist, oder null. */
  abstract readonly sitzung: Signal<Sitzung | null>;
  /** „falsch“: Benutzername oder Passwort stimmen nicht. */
  abstract login(benutzername: string, passwort: string): Observable<Anmeldung>;
  /** Der zweite Schritt. „falsch“: Der Code stimmt nicht, ist abgelaufen oder schon verwendet. */
  abstract codeEinloesen(vorgang: string, code: string): Observable<'angemeldet' | 'falsch'>;
  abstract logout(): Observable<void>;
}

/** So viele Mitglieder stehen auf einer Seite der Liste. */
export const PRO_SEITE = 50;

export interface MemberListe {
  /** Die Mitglieder dieser Seite. */
  treffer: Member[];
  /** Anzahl aller Mitglieder, die zum Filter passen. */
  anzahl: number;
  /** Gezählt ab 1. Gibt es die gewünschte Seite nicht mehr, ist es die letzte. */
  seite: number;
  /** Anzahl aller Mitglieder, unabhängig vom Filter. */
  gesamt: number;
}

export abstract class MemberService {
  /** Sortiert werden alle Treffer, nicht nur die Seite. Ohne Angabe die neueste Nummer zuerst. */
  abstract list(
    filter: MemberFilter,
    seite: number,
    sortierung?: Sortierung,
  ): Observable<MemberListe>;
  /** Für die Suche mit Strg+K, höchstens 8 Treffer. */
  abstract search(eingabe: string): Observable<Member[]>;
  /** Die Mitglieder, die der angemeldete Benutzer zuletzt mit get() geöffnet hat, höchstens 5. */
  abstract zuletztGeoeffnet(): Observable<Member[]>;
  abstract count(): Observable<number>;
  /**
   * Öffnet eine Akte und merkt sie für zuletztGeoeffnet() vor.
   * Der Schlüssel sieht aus wie „2019-200716“. Liefert null, wenn es das Mitglied nicht gibt.
   */
  abstract get(key: string): Observable<MemberAkte | null>;
  /**
   * Alle aktiven Personen. Für Dienstplan, Termine und Beratungen mit nurImDienstplan() auswählen.
   * `leise`: ohne Fehlermeldung.
   */
  abstract berater(leise?: boolean): Observable<Teammitglied[]>;
  abstract create(neu: NeuesMitglied): Observable<MemberAkte>;
  /** Der Antrag wird nach dem Anlegen gedruckt und kommt unterschrieben zurück, auch ohne Datei. */
  abstract antragAblegen(
    key: string,
    unterschrieben: boolean,
    datei: File | null,
  ): Observable<MemberAkte>;
  /** Legt eine Datei zu den Dokumenten, am Antrag ändert das nichts. */
  abstract dokumentAblegen(key: string, datei: File): Observable<MemberAkte>;
  /** Wo sich die Datei zu einem Dokument abrufen lässt, oder null, wenn es sie nicht gibt. */
  abstract dokumentAdresse(key: string, id: string): string | null;
  abstract addBeratung(key: string, beratung: NeueBeratung): Observable<MemberAkte>;
  abstract addPayment(key: string, zahlung: Payment): Observable<MemberAkte>;
  abstract setStatus(key: string, status: MemberStatus): Observable<MemberAkte>;
  /** `vorher` ist der Stand, der beim Bearbeiten zu sehen war. */
  abstract updateStammdaten(
    key: string,
    vorher: StammdatenAenderung,
    neu: StammdatenAenderung,
  ): Observable<MemberAkte>;
  /** Speichert die verglichenen Angaben, danach ist der Hinweis „Daten prüfen“ weg. */
  abstract datenGeprueft(key: string, angaben: Personenangaben): Observable<MemberAkte>;
  abstract notizAnlegen(key: string, text: string): Observable<MemberAkte>;
  /** `vorher` ist die Notiz, die beim Bearbeiten zu sehen war. */
  abstract notizAendern(key: string, vorher: Note, text: string): Observable<MemberAkte>;
  abstract notizLoeschen(key: string, id: string): Observable<MemberAkte>;
  abstract sperren(key: string, grund: string): Observable<MemberAkte>;
  /** Der Eintrag bleibt stehen und ist danach aufgehoben. */
  abstract sperreAufheben(key: string, id: string): Observable<MemberAkte>;
  /** Steht das Mitglied auf der Sperrliste? Zählt nicht als geöffnet, deshalb ohne Grund. */
  abstract istGesperrt(key: string): Observable<boolean>;
  abstract remove(key: string): Observable<void>;
}

/** Zugänge und Passwörter gibt es nur mit Backend. */
export abstract class ZugangService {
  /** Alle Zugänge, auch die gesperrten. */
  abstract list(): Observable<Zugang[]>;
  abstract create(neu: NeuerZugang): Observable<Zugang>;
  abstract update(id: string, aenderung: ZugangAenderung): Observable<Zugang>;
  abstract eigenesPasswortAendern(bisher: string, neu: string): Observable<void>;
}

/** Angaben zum Verein, die nicht ins öffentliche Repository gehören. */
export abstract class VereinService {
  abstract angaben(): Observable<Vereinsangaben>;
}

export abstract class LeistungService {
  /** Alle Leistungen, auch die inaktiven, die älteste zuerst. `leise`: ohne Fehlermeldung. */
  abstract list(leise?: boolean): Observable<Leistung[]>;
  abstract create(neu: NeueLeistung): Observable<Leistung>;
  /** `vorher` ist, was zu sehen war. Hat jemand inzwischen etwas geändert, wird nichts gespeichert. */
  abstract update(vorher: Leistung, neu: NeueLeistung): Observable<Leistung>;
}

export abstract class DienstplanService {
  /** Ein Eintrag für jeden Tag im Zeitraum. Beide Grenzen zählen mit. `leise`: ohne Fehlermeldung. */
  abstract list(von: string, bis: string, leise?: boolean): Observable<Tagesplan[]>;
  /**
   * Trägt ein, wer da ist und wer davon an der Rezeption sitzt. null löscht den Eintrag wieder.
   * false heißt: Nichts gespeichert, weil sich der Tag seit `vorher` geändert hat oder `neu` nicht
   * mehr gilt.
   */
  abstract setzeDienst(
    datum: string,
    vorher: Dienst | null,
    neu: Dienst | null,
  ): Observable<boolean>;
  abstract sperreAnlegen(neu: NeueSperre): Observable<Sperre>;
  abstract sperreAendern(vorher: Sperre, neu: NeueSperre): Observable<Sperre>;
  abstract sperreLoeschen(id: string): Observable<void>;
}

export abstract class TerminService {
  /**
   * Termine im Zeitraum, nach Datum und Uhrzeit sortiert. Beide Grenzen zählen mit.
   * Abgesagte sind nur auf Wunsch dabei. `leise`: ohne Fehlermeldung.
   */
  abstract list(
    von: string,
    bis: string,
    mitAbgesagten?: boolean,
    leise?: boolean,
  ): Observable<Termin[]>;
  /** Alle Termine eines Mitglieds, auch abgesagte, die neuesten zuerst. */
  abstract vonMitglied(key: string): Observable<Termin[]>;
  /** Liefert null, wenn in dieser Zeit niemand Passendes mehr frei ist, siehe istFrei() in termine.ts. */
  abstract create(neu: NeuerTermin): Observable<Termin | null>;
  /** Wie create(). Bleiben Zeit und Person gleich, gelingt das Speichern immer. */
  abstract update(vorher: Termin, neu: NeuerTermin): Observable<Termin | null>;
  /** null heißt: Jemand hat den Termin inzwischen geändert, er ist nicht abgesagt. */
  abstract absagen(vorher: Termin): Observable<Termin | null>;
  /** "" nimmt die Angabe zurück. null heißt: Jemand hat den Termin inzwischen geändert. */
  abstract setAnwesenheit(vorher: Termin, anwesenheit: Anwesenheit | ''): Observable<Termin | null>;
}

/** Der Chat zwischen den Mitarbeiter:innen. Man sieht nur Unterhaltungen, bei denen man dabei ist. */
export abstract class NachrichtenService {
  /** Die mit der neuesten Nachricht zuerst. `leise`: ohne Fehlermeldung. */
  abstract unterhaltungen(leise?: boolean): Observable<Unterhaltung[]>;
  /** Die neuesten `anzahl`, die älteste davon zuerst. Nach einem Jahr sind Nachrichten gelöscht. */
  abstract nachrichten(
    unterhaltungId: string,
    anzahl: number,
    leise?: boolean,
  ): Observable<Nachrichtenliste>;
  abstract senden(unterhaltungId: string, neu: NeueNachricht): Observable<Nachricht>;
  /** Merkt, dass alles bis zu dieser Nachricht gelesen ist. */
  abstract gelesen(unterhaltungId: string, nachrichtId: string): Observable<void>;
  /**
   * Die ids der anderen. Mit einer Person: die Direktnachrichten mit ihr, auch wenn es sie schon gibt.
   * Mit mehreren: eine neue Gruppe, dann braucht sie einen Namen.
   */
  abstract beginnen(personen: string[], name: string): Observable<Unterhaltung>;
  /**
   * Name und Personen einer Gruppe. `vorher` ist, was zu sehen war. Ohne `darfAendern` lassen sich
   * nur Personen hinzufügen.
   */
  abstract aendern(
    unterhaltungId: string,
    vorher: GruppenAngaben,
    neu: GruppenAngaben,
  ): Observable<Unterhaltung>;
  /** Nur eigene. Die Nachricht verschwindet für alle. */
  abstract loeschen(nachrichtId: string): Observable<void>;
}

export interface ErledigteAufgaben {
  /** Die zuletzt abgehakte zuerst, PRO_SEITE je Seite. */
  aufgaben: Aufgabe[];
  anzahl: number;
  /** Gezählt ab 1. Gibt es die gewünschte Seite nicht mehr, ist es die letzte. */
  seite: number;
}

/** Aufgaben der Mitarbeiter:innen. Alle dürfen alle sehen, ändern und abhaken. */
export abstract class AufgabenService {
  /** Alle offenen, die früheste Fälligkeit zuerst, ohne Datum am Ende. `leise`: ohne Fehlermeldung. */
  abstract offene(leise?: boolean): Observable<Aufgabe[]>;
  abstract erledigte(seite: number): Observable<ErledigteAufgaben>;
  abstract create(neu: NeueAufgabe): Observable<Aufgabe>;
  abstract update(id: string, aufgabe: NeueAufgabe): Observable<Aufgabe>;
  /** Abhaken, oder mit false wieder offen machen. */
  abstract erledigen(id: string, erledigt: boolean): Observable<Aufgabe>;
  /** Nur die eigenen, außer mit dem Recht „fremdes_loeschen“. */
  abstract remove(id: string): Observable<void>;
}

/** Allgemeine Dateien in Ordnern, keine Unterlagen von Mitgliedern. Die id "" ist ganz oben. */
export abstract class DateienService {
  /** Alle Ordner, nach Namen sortiert. */
  abstract ordner(): Observable<Ordner[]>;
  abstract ordnerAnlegen(neu: OrdnerAngaben): Observable<Ordner>;
  /** Umbenennen und Verschieben. */
  abstract ordnerAendern(id: string, angaben: OrdnerAngaben): Observable<Ordner>;
  /** Mit allen Unterordnern, die Dateien darin kommen in den Papierkorb. */
  abstract ordnerLoeschen(id: string): Observable<void>;
  /** Die Dateien direkt im Ordner, mit `suche` die Treffer aus allen Ordnern. */
  abstract dateien(ordnerId: string, suche: string): Observable<Datei[]>;
  /** Lehnt der Server die Datei ab, kommt ein Fehler mit dem Grund als Text. */
  abstract hochladen(ordnerId: string, datei: File): Observable<Datei>;
  /** Wo sich die Datei abrufen lässt, oder null, wenn das nicht geht. */
  abstract dateiAdresse(id: string): string | null;
  /** Umbenennen und Verschieben. */
  abstract aendern(id: string, angaben: DateiAngaben): Observable<Datei>;
  /** In den Papierkorb, dort bleibt sie 30 Tage. */
  abstract loeschen(id: string): Observable<void>;
  /** Die zuletzt gelöschte zuerst. */
  abstract papierkorb(): Observable<GeloeschteDatei[]>;
  abstract wiederherstellen(id: string): Observable<Datei>;
}

export interface Statistik {
  mitglieder: number;
  mitgliederImMonat: number;
  beitraege: number;
  beitraegeVorjahr: number;
  neue: number;
  neueVorjahr: number;
  beratungen: number;
  beratungenVorjahr: number;
  /** Beratungen pro Berater:in, die Werte in der Reihenfolge von TOPICS. */
  berater: { name: string; values: number[] }[];
  topicSummen: { name: Topic; anzahl: number }[];
  arten: { name: Art; anzahl: number }[];
  quellen: { name: string; anzahl: number }[];
  zeitraeume: { name: string; beitraege: number; anmeldungen: number }[];
}

export abstract class StatsService {
  abstract overview(): Observable<Statistik>;
}

export interface MitgliedZeile {
  year: number;
  num: number;
  vorname: string;
  nachname: string;
  geburt: string;
  svn: string;
  adresse: string;
  mobil: string;
  email: string;
  seit: string;
  status: MemberStatus;
}

export interface ZahlungsZeile {
  year: number;
  num: number;
  /** Beide "" bei gelöschten Mitgliedern. */
  vorname: string;
  nachname: string;
  zahlung: Payment;
}

/** Daten für die Berichte. Beide Grenzen des Zeitraums zählen mit. */
export abstract class ReportService {
  /** Mitglieder, die im Zeitraum eingetreten sind. */
  abstract members(von: string, bis: string): Observable<MitgliedZeile[]>;
  /** Zahlungen, deren Zahlungsdatum im Zeitraum liegt. */
  abstract payments(von: string, bis: string): Observable<ZahlungsZeile[]>;
}

export interface ProtokollListe {
  eintraege: ProtokollEintrag[];
  /** Alle Treffer, nicht nur die auf dieser Seite. */
  anzahl: number;
  seite: number;
}

/** Wer was gemacht hat. Gibt es nur mit Backend. */
export abstract class ProtokollService {
  /** Das Neueste zuerst. `nr` darf auch nur ein Teil der Mitgliedsnummer sein. */
  abstract list(nr: string, seite: number): Observable<ProtokollListe>;
  /** Alle Einträge im Zeitraum, beide Grenzen zählen mit. Auch das steht danach im Protokoll. */
  abstract exportieren(von: string, bis: string): Observable<ProtokollEintrag[]>;
}
