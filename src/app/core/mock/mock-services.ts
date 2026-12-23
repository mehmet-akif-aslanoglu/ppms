import { Injectable, Provider, inject, signal } from '@angular/core';
import { Observable, defer, of } from 'rxjs';
import { formatAdresse, kontaktWerte } from '../antrag';
import { formatDatum, jahrVon, liegtZwischen, parseDatum, sortierwert } from '../datum';
import { heute } from '../heute';
import {
  KontaktArt,
  Member,
  MemberAkte,
  MemberStatus,
  NeueBeratung,
  NeuesMitglied,
  Payment,
  Stammdaten,
  TOPICS,
  memberKey,
} from '../models';
import {
  AuthService,
  MemberListe,
  MemberService,
  ReportService,
  Sitzung,
  Statistik,
  StatsService,
  ZahlungsZeile,
} from '../services';
import { MemberFilter, passtZuFilter, passtZurSuche } from '../suche';
import { ART_COUNTS, COUNSELLOR_CHART, PERIODS, SOURCE_COUNTS, VORJAHR } from './beispieldaten';
import { MockStore } from './mock-store';

/** Führt die Arbeit wie ein HTTP-Aufruf erst beim Abonnieren aus. */
const antwort = <T>(arbeit: () => T): Observable<T> => defer(() => of(arbeit()));

// ---------- Anmeldung ----------

const SITZUNG = 'ppms.sitzung';

/** Keine echte Anmeldung, nur für die Demo. */
@Injectable()
export class MockAuthService extends AuthService {
  private readonly _sitzung = signal(liesSitzung());
  readonly sitzung = this._sitzung.asReadonly();

  login(benutzername: string, passwort: string): Observable<boolean> {
    return antwort(() => {
      if (benutzername.trim() !== 'defne.duru' || passwort !== 'demo1234') return false;
      const sitzung: Sitzung = { name: 'Defne Duru', rolle: 'Beraterin' };
      localStorage.setItem(SITZUNG, JSON.stringify(sitzung));
      this._sitzung.set(sitzung);
      return true;
    });
  }

  logout(): Observable<void> {
    return antwort(() => {
      localStorage.removeItem(SITZUNG);
      this._sitzung.set(null);
    });
  }
}

function liesSitzung(): Sitzung | null {
  try {
    const sitzung = JSON.parse(localStorage.getItem(SITZUNG) ?? 'null');
    return typeof sitzung?.name === 'string' ? sitzung : null;
  } catch {
    return null; // Unlesbarer Eintrag: wie nicht angemeldet.
  }
}

// ---------- Mitglieder ----------

const nachNummer = (a: Member, b: Member): number => b.num - a.num;
const neuesteZuerst = (a: { datum: string }, b: { datum: string }): number =>
  sortierwert(b.datum).localeCompare(sortierwert(a.datum));

@Injectable()
export class MockMemberService extends MemberService {
  private readonly store = inject(MockStore);
  private readonly auth = inject(AuthService);

  /** Pro Benutzer die geöffneten Akten, die neueste zuerst. Nur im Speicher, nach dem Neuladen leer. */
  private readonly geoeffnet = new Map<string, string[]>();

  list(filter: MemberFilter): Observable<MemberListe> {
    return antwort(() => ({
      treffer: this.finde((m) => passtZuFilter(m, filter)),
      gesamt: this.store.gesamt(),
    }));
  }

  search(eingabe: string): Observable<Member[]> {
    return antwort(() => this.finde((m) => passtZurSuche(m, eingabe)).slice(0, 8));
  }

  zuletztGeoeffnet(): Observable<Member[]> {
    return antwort(() =>
      this.meineGeoeffneten()
        .map((key) => this.store.finde(key)?.member)
        .filter((m) => m !== undefined) // inzwischen gelöscht
        .slice(0, 5),
    );
  }

  count(): Observable<number> {
    return antwort(() => this.store.gesamt());
  }

  get(key: string): Observable<MemberAkte | null> {
    return antwort(() => {
      const akte = this.store.finde(key);
      if (!akte) return null;
      const andere = this.meineGeoeffneten().filter((k) => k !== memberKey(akte.member));
      this.geoeffnet.set(this.benutzer(), [key, ...andere]);
      return akte;
    });
  }

  nextNumber(): Observable<{ year: number; num: number }> {
    return antwort(() => ({ year: jahrVon(heute()), num: this.store.naechsteNummer }));
  }

  create(neu: NeuesMitglied): Observable<MemberAkte> {
    return antwort(() => {
      const kontakt = (art: KontaktArt): string => kontaktWerte(neu.kontakte, art);
      const { titel, geschlecht, staatsangehoerigkeit, herkunft, antragUnterschrieben } = neu;

      return this.store.hinzufuegen({
        member: {
          year: jahrVon(heute()),
          num: this.store.naechsteNummer,
          vorname: neu.vorname.trim(),
          nachname: neu.nachname.trim(),
          geburt: neu.geburt,
          svn: neu.svn,
          plz: neu.plz.trim(),
          ort: neu.ort.trim(),
          // Nur das wirklich bezahlte Jahr bekommt die Marke, alle anderen bleiben offen.
          marks: { [neu.zahlung.jahr]: 'bezahlt' },
          status: 'Aktiv',
          seit: heute(),
        },
        detail: {
          beratungen: [],
          payments: [neu.zahlung],
          notes: [],
          docs: neu.antragDatei ? [{ name: neu.antragDatei.name, datum: heute() }] : [],
          sperrliste: [],
          survey: neu.quelle,
          adresse: formatAdresse(neu),
          mobil: kontakt('Mobil'),
          festnetz: kontakt('Festnetz'),
          arbeit: kontakt('Arbeit'),
          email: kontakt('E-Mail'),
          sprache: kontakt('Sprache'),
          arbeitgeber: kontakt('Arbeitgeber'),
          partnerLabel: 'Partner:in',
          partner: '',
          kinder: '',
          angelegtVon: this.auth.sitzung()?.name ?? '',
          aufnahme: { titel, geschlecht, staatsangehoerigkeit, herkunft, antragUnterschrieben },
        },
      });
    });
  }

  addBeratung(key: string, beratung: NeueBeratung): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => {
      const neu = {
        ...beratung,
        id: crypto.randomUUID(),
        datum: heute(),
        attachment: false,
      };
      return { member, detail: { ...detail, beratungen: [neu, ...detail.beratungen] } };
    });
  }

  addPayment(key: string, zahlung: Payment): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({
      member: { ...member, marks: { ...member.marks, [zahlung.jahr]: 'bezahlt' } },
      detail: { ...detail, payments: [...detail.payments, zahlung].sort(neuesteZuerst) },
    }));
  }

  setStatus(key: string, status: MemberStatus): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({ member: { ...member, status }, detail }));
  }

  updateStammdaten(key: string, stammdaten: Stammdaten): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => {
      // Der Wohnort in der Mitgliederliste folgt der Adresse, z. B. „…, 1100 Wien“.
      const wohnort = /,\s*(\d{4,5})\s+([^,]+)/.exec(stammdaten.adresse);
      return {
        member: wohnort ? { ...member, plz: wohnort[1], ort: wohnort[2].trim() } : member,
        detail: { ...detail, ...stammdaten },
      };
    });
  }

  remove(key: string): Observable<void> {
    return antwort(() => this.store.loeschen(key));
  }

  private benutzer(): string {
    return this.auth.sitzung()?.name ?? '';
  }

  private meineGeoeffneten(): string[] {
    return this.geoeffnet.get(this.benutzer()) ?? [];
  }

  private finde(passt: (m: Member) => boolean): Member[] {
    return this.store
      .akten()
      .map((a) => a.member)
      .filter(passt)
      .sort(nachNummer);
  }

  private aendern(key: string, aendere: (akte: MemberAkte) => MemberAkte): Observable<MemberAkte> {
    return antwort(() => this.store.aendern(key, aendere));
  }
}

// ---------- Übersicht ----------

/**
 * Die Zahlen gelten für alle Mitglieder. Dazu kommt, was sich seit dem Start der Demo geändert hat,
 * damit eine neue Beratung oder Zahlung auch in der Übersicht ankommt.
 */
@Injectable()
export class MockStatsService extends StatsService {
  private readonly store = inject(MockStore);

  overview(): Observable<Statistik> {
    return antwort(() => {
      const jahr = jahrVon(heute());
      const imJahr = (e: { datum: string }) => jahrVon(e.datum) === jahr;
      const spannen = zeitraeume();

      const beitraege = (z: Zeitraum) =>
        this.seitStart((a) =>
          a.detail.payments
            .filter((p) => liegtZwischen(p.datum, ...z))
            .reduce((summe, p) => summe + p.betrag, 0),
        );
      const anmeldungen = (z: Zeitraum) =>
        this.seitStart((a) => (liegtZwischen(a.member.seit, ...z) ? 1 : 0));
      const beratungen = (passt: (b: { topic: string; art: string; berater: string }) => boolean) =>
        this.seitStart((a) => a.detail.beratungen.filter((b) => imJahr(b) && passt(b)).length);

      const berater = COUNSELLOR_CHART.map(({ name, values }) => ({
        name,
        values: values.map(
          (n, i) => n + beratungen((b) => b.berater === name && b.topic === TOPICS[i].name),
        ),
      }));
      const topicSummen = TOPICS.map((topic, i) => ({
        name: topic.name,
        anzahl: berater.reduce((summe, b) => summe + b.values[i], 0),
      }));
      const tabelle = PERIODS.map(([name, euro, anzahl], i) => ({
        name,
        beitraege: euro + beitraege(spannen[i]),
        anmeldungen: anzahl + anmeldungen(spannen[i]),
      }));

      return {
        mitglieder: this.store.gesamt(),
        mitgliederImMonat: tabelle[2].anmeldungen,
        beitraege: tabelle[4].beitraege,
        beitraegeVorjahr: VORJAHR.beitraege,
        neue: tabelle[4].anmeldungen,
        neueVorjahr: VORJAHR.neue,
        beratungen: topicSummen.reduce((summe, t) => summe + t.anzahl, 0),
        beratungenVorjahr: VORJAHR.beratungen,
        berater,
        topicSummen,
        arten: ART_COUNTS.map(([name, n]) => ({
          name,
          anzahl: n + beratungen((b) => b.art === name),
        })),
        quellen: SOURCE_COUNTS.map(([name, n]) => ({
          name,
          anzahl: n + this.seitStart((a) => (a.detail.survey === name ? 1 : 0)),
        })),
        zeitraeume: tabelle,
      };
    });
  }

  /** Zählt etwas über alle Beispiele und zieht den Stand vom Start ab. */
  private seitStart(zaehle: (akte: MemberAkte) => number): number {
    const summe = (akten: readonly MemberAkte[]) => akten.reduce((s, a) => s + zaehle(a), 0);
    return summe(this.store.akten()) - summe(this.store.start);
  }
}

type Zeitraum = [von: string, bis: string];

/** Heute, diese Woche (ab Montag), Monat, Vormonat, Jahr, immer: gleiche Reihenfolge wie PERIODS. */
function zeitraeume(): Zeitraum[] {
  const tag = parseDatum(heute())!;
  const [j, m, t] = [tag.getFullYear(), tag.getMonth(), tag.getDate()];
  const seitMontag = (tag.getDay() + 6) % 7;
  const spanne = (von: Date, bis: Date): Zeitraum => [formatDatum(von), formatDatum(bis)];
  return [
    spanne(tag, tag),
    spanne(new Date(j, m, t - seitMontag), new Date(j, m, t - seitMontag + 6)),
    spanne(new Date(j, m, 1), new Date(j, m + 1, 0)),
    spanne(new Date(j, m - 1, 1), new Date(j, m, 0)),
    spanne(new Date(j, 0, 1), new Date(j, 11, 31)),
    ['01.01.1900', '31.12.2999'],
  ];
}

// ---------- Berichte ----------

@Injectable()
export class MockReportService extends ReportService {
  private readonly store = inject(MockStore);

  members(von: string, bis: string): Observable<MemberAkte[]> {
    return antwort(() =>
      this.sortiert().filter(({ member }) => liegtZwischen(member.seit, von, bis)),
    );
  }

  payments(von: string, bis: string): Observable<ZahlungsZeile[]> {
    return antwort(() =>
      this.sortiert()
        .flatMap(({ member, detail }) => detail.payments.map((zahlung) => ({ member, zahlung })))
        .filter(({ zahlung }) => liegtZwischen(zahlung.datum, von, bis))
        .sort((a, b) => neuesteZuerst(a.zahlung, b.zahlung)),
    );
  }

  private sortiert(): MemberAkte[] {
    return [...this.store.akten()].sort((a, b) => nachNummer(a.member, b.member));
  }
}

/** Hier später gegen eine HTTP-Umsetzung tauschen, siehe README. */
export const provideMockServices = (): Provider[] => [
  { provide: AuthService, useClass: MockAuthService },
  { provide: MemberService, useClass: MockMemberService },
  { provide: StatsService, useClass: MockStatsService },
  { provide: ReportService, useClass: MockReportService },
];
