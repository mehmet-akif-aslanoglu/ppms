import { Signal } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Art,
  Member,
  MemberAkte,
  MemberStatus,
  NeueBeratung,
  NeuesMitglied,
  Payment,
  Stammdaten,
  Topic,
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
