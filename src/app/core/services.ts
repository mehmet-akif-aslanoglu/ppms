import { Signal } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Art,
  Leistung,
  Member,
  MemberAkte,
  MemberStatus,
  NeueBeratung,
  Nachricht,
  NeueLeistung,
  NeueNachricht,
  NeueSperre,
  NeuerTermin,
  NeuesMitglied,
  Payment,
  Stammdaten,
  Sperre,
  Tagesplan,
  Termin,
  Topic,
  Unterhaltung,
} from './models';
import { MemberFilter } from './suche';

/**
 * Die Schnittstelle zwischen Oberfläche und Daten. Komponenten kennen nur diese Klassen.
 * Welche Umsetzung dahinter steckt, entscheidet allein app.config.ts:
 * heute die Beispieldaten im Speicher (core/mock), später HTTP-Aufrufe an FastAPI.
 *
 * Jedes Observable liefert wie HttpClient genau einen Wert und ist dann fertig.
 * Nach dem Speichern kommt die aktualisierte Akte zurück.
 */

export interface Sitzung {
  name: string;
  rolle: string;
}

export abstract class AuthService {
  /** Wer gerade angemeldet ist, oder null. */
  abstract readonly sitzung: Signal<Sitzung | null>;
  /** Liefert false, wenn Benutzername oder Passwort nicht stimmen. */
  abstract login(benutzername: string, passwort: string): Observable<boolean>;
  abstract logout(): Observable<void>;
}

export interface MemberListe {
  treffer: Member[];
  /** Anzahl aller Mitglieder, unabhängig vom Filter. */
  gesamt: number;
}

export abstract class MemberService {
  abstract list(filter: MemberFilter): Observable<MemberListe>;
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
  abstract nextNumber(): Observable<{ year: number; num: number }>;
  abstract create(neu: NeuesMitglied): Observable<MemberAkte>;
  abstract addBeratung(key: string, beratung: NeueBeratung): Observable<MemberAkte>;
  abstract addPayment(key: string, zahlung: Payment): Observable<MemberAkte>;
  abstract setStatus(key: string, status: MemberStatus): Observable<MemberAkte>;
  abstract updateStammdaten(key: string, stammdaten: Stammdaten): Observable<MemberAkte>;
  abstract remove(key: string): Observable<void>;
}

export abstract class LeistungService {
  /** Alle Leistungen, auch die inaktiven. */
  abstract list(): Observable<Leistung[]>;
  abstract create(neu: NeueLeistung): Observable<Leistung>;
  abstract update(id: string, leistung: NeueLeistung): Observable<Leistung>;
}

export abstract class DienstplanService {
  /** Ein Eintrag für jeden Tag im Zeitraum. Beide Grenzen zählen mit. */
  abstract list(von: string, bis: string): Observable<Tagesplan[]>;
  /** Trägt ein, wer da ist. null löscht den Eintrag wieder. */
  abstract setzeAnwesend(datum: string, anwesend: string[] | null): Observable<void>;
  abstract sperreAnlegen(neu: NeueSperre): Observable<Sperre>;
  abstract sperreAendern(id: string, sperre: NeueSperre): Observable<Sperre>;
  abstract sperreLoeschen(id: string): Observable<void>;
}

export abstract class TerminService {
  /**
   * Termine im Zeitraum, nach Datum und Uhrzeit sortiert. Beide Grenzen zählen mit.
   * Abgesagte sind nur auf Wunsch dabei.
   */
  abstract list(von: string, bis: string, mitAbgesagten?: boolean): Observable<Termin[]>;
  /** Alle Termine eines Mitglieds, auch abgesagte, die neuesten zuerst. */
  abstract vonMitglied(key: string): Observable<Termin[]>;
  /** Liefert null, wenn in dieser Zeit niemand Passendes mehr frei ist, siehe istFrei() in termine.ts. */
  abstract create(neu: NeuerTermin): Observable<Termin | null>;
  /** Wie create(). Bleiben Zeit und Person gleich, gelingt das Speichern immer. */
  abstract update(id: string, termin: NeuerTermin): Observable<Termin | null>;
  abstract absagen(id: string): Observable<Termin>;
}

/** Der Chat zwischen den Mitarbeiter:innen. Man sieht nur Unterhaltungen, bei denen man dabei ist. */
export abstract class NachrichtenService {
  /** Die mit der neuesten Nachricht zuerst. */
  abstract unterhaltungen(): Observable<Unterhaltung[]>;
  /** Die älteste zuerst. Nach einem Jahr sind Nachrichten gelöscht. */
  abstract nachrichten(unterhaltungId: string): Observable<Nachricht[]>;
  abstract senden(unterhaltungId: string, neu: NeueNachricht): Observable<Nachricht>;
  /** Merkt, dass alles bis zu dieser Nachricht gelesen ist. */
  abstract gelesen(unterhaltungId: string, nachrichtId: string): Observable<void>;
  /**
   * Mit einer Person: die Direktnachrichten mit ihr, auch wenn es sie schon gibt.
   * Mit mehreren: eine neue Gruppe, dann braucht sie einen Namen.
   */
  abstract beginnen(personen: string[], name: string): Observable<Unterhaltung>;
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

export interface ZahlungsZeile {
  member: Member;
  zahlung: Payment;
}

/** Daten für die Berichte. Beide Grenzen des Zeitraums zählen mit. */
export abstract class ReportService {
  /** Mitglieder, die im Zeitraum eingetreten sind. */
  abstract members(von: string, bis: string): Observable<MemberAkte[]>;
  /** Zahlungen, deren Zahlungsdatum im Zeitraum liegt. */
  abstract payments(von: string, bis: string): Observable<ZahlungsZeile[]>;
}
