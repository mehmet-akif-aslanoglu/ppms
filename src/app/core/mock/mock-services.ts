import { Injectable, Provider, inject, signal } from '@angular/core';
import { Observable, defer, of } from 'rxjs';
import { formatAdresse, kontaktWerte } from '../antrag';
import { formatDatum, jahrVon, liegtZwischen, parseDatum, sortierwert } from '../datum';
import { heute, jetzt } from '../heute';
import {
  KontaktArt,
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
  Sperre,
  Stammdaten,
  TOPICS,
  Tagesplan,
  Termin,
  Unterhaltung,
  Verweis,
  memberKey,
  memberName,
} from '../models';
import {
  AuthService,
  DienstplanService,
  LeistungService,
  MemberListe,
  MemberService,
  NachrichtenService,
  ReportService,
  Sitzung,
  Statistik,
  StatsService,
  TerminService,
  ZahlungsZeile,
} from '../services';
import { istAbgelaufen } from '../nachrichten';
import { MemberFilter, passtZuFilter, passtZurSuche } from '../suche';
import { istFrei, plusTage } from '../termine';
import { ART_COUNTS, COUNSELLOR_CHART, PERIODS, SOURCE_COUNTS, VORJAHR } from './beispieldaten';
import { MockNachricht, MockUnterhaltung } from './beispielnachrichten';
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

// ---------- Leistungen und Termine ----------

@Injectable()
export class MockLeistungService extends LeistungService {
  private readonly store = inject(MockStore);

  list(): Observable<Leistung[]> {
    return antwort(() => [...this.store.leistungen()]);
  }

  create(neu: NeueLeistung): Observable<Leistung> {
    return antwort(() => {
      const leistung = { ...neu, id: crypto.randomUUID() };
      this.store.leistungen.update((alle) => [...alle, leistung]);
      return leistung;
    });
  }

  update(id: string, werte: NeueLeistung): Observable<Leistung> {
    return antwort(() => {
      const leistung = { ...werte, id };
      this.store.leistungen.update((alle) => alle.map((l) => (l.id === id ? leistung : l)));
      return leistung;
    });
  }
}

@Injectable()
export class MockDienstplanService extends DienstplanService {
  private readonly store = inject(MockStore);

  list(von: string, bis: string): Observable<Tagesplan[]> {
    return antwort(() => {
      const tage: Tagesplan[] = [];
      for (let tag = von; liegtZwischen(tag, von, bis); tag = plusTage(tag, 1)) {
        tage.push(tagesplan(this.store, tag));
      }
      return tage;
    });
  }

  setzeAnwesend(datum: string, anwesend: string[] | null): Observable<void> {
    return antwort(() =>
      this.store.anwesend.update(({ [datum]: _, ...andere }) =>
        anwesend ? { ...andere, [datum]: anwesend } : andere,
      ),
    );
  }

  sperreAnlegen(neu: NeueSperre): Observable<Sperre> {
    return antwort(() => {
      const sperre = { ...neu, id: crypto.randomUUID() };
      this.store.sperren.update((alle) => [...alle, sperre]);
      return sperre;
    });
  }

  sperreAendern(id: string, werte: NeueSperre): Observable<Sperre> {
    return antwort(() => {
      const sperre = { ...werte, id };
      this.store.sperren.update((alle) => alle.map((s) => (s.id === id ? sperre : s)));
      return sperre;
    });
  }

  sperreLoeschen(id: string): Observable<void> {
    return antwort(() => this.store.sperren.update((alle) => alle.filter((s) => s.id !== id)));
  }
}

const tagesplan = (store: MockStore, datum: string): Tagesplan => ({
  datum,
  anwesend: store.anwesend()[datum] ?? null,
  sperren: store.sperren().filter((s) => liegtZwischen(datum, s.von, s.bis)),
});

const zeitpunkt = (t: Termin): string => sortierwert(t.datum) + t.von;

@Injectable()
export class MockTerminService extends TerminService {
  private readonly store = inject(MockStore);

  list(von: string, bis: string, mitAbgesagten = false): Observable<Termin[]> {
    return antwort(() =>
      this.store
        .termine()
        .filter(
          (t) => (mitAbgesagten || t.status === 'Geplant') && liegtZwischen(t.datum, von, bis),
        )
        .sort((a, b) => zeitpunkt(a).localeCompare(zeitpunkt(b))),
    );
  }

  vonMitglied(key: string): Observable<Termin[]> {
    return antwort(() =>
      this.store
        .termine()
        .filter((t) => t.mitglied === key)
        .sort((a, b) => zeitpunkt(b).localeCompare(zeitpunkt(a))),
    );
  }

  create(neu: NeuerTermin): Observable<Termin | null> {
    return antwort(() => {
      if (!this.istFrei(neu)) return null;
      const termin: Termin = { ...neu, id: crypto.randomUUID(), status: 'Geplant' };
      this.store.termine.update((alle) => [...alle, termin]);
      return termin;
    });
  }

  update(id: string, werte: NeuerTermin): Observable<Termin | null> {
    return antwort(() => {
      const alt = this.store.termine().find((t) => t.id === id);
      const bleibt =
        alt?.datum === werte.datum &&
        alt.von === werte.von &&
        alt.dauer === werte.dauer &&
        alt.berater === werte.berater;
      return bleibt || this.istFrei(werte, id) ? this.ersetze(id, werte) : null;
    });
  }

  absagen(id: string): Observable<Termin> {
    return antwort(() => this.ersetze(id, { status: 'Abgesagt' }));
  }

  private istFrei(neu: NeuerTermin, eigeneId?: string): boolean {
    const andere = this.store
      .termine()
      .filter((t) => t.id !== eigeneId && t.status === 'Geplant' && t.datum === neu.datum);
    return istFrei(neu, andere, tagesplan(this.store, neu.datum));
  }

  private ersetze(id: string, werte: Partial<Termin>): Termin {
    const alt = this.store.termine().find((t) => t.id === id);
    if (!alt) throw new Error(`Termin ${id} gibt es nicht.`);
    const neu = { ...alt, ...werte };
    this.store.termine.update((alle) => alle.map((t) => (t === alt ? neu : t)));
    return neu;
  }
}

// ---------- Nachrichten ----------

@Injectable()
export class MockNachrichtenService extends NachrichtenService {
  private readonly store = inject(MockStore);
  private readonly sitzung = inject(AuthService).sitzung;

  unterhaltungen(): Observable<Unterhaltung[]> {
    return antwort(() => this.meine().map((u) => this.zeige(u)));
  }

  nachrichten(unterhaltungId: string): Observable<Nachricht[]> {
    return antwort(() => this.verlauf(this.finde(unterhaltungId)).map((n) => this.loeseAuf(n)));
  }

  senden(unterhaltungId: string, neu: NeueNachricht): Observable<Nachricht> {
    return antwort(() => {
      const alt = this.finde(unterhaltungId);
      const nachricht: MockNachricht = {
        ...neu,
        id: crypto.randomUUID(),
        von: this.ich(),
        datum: heute(),
        zeit: jetzt(),
      };
      this.nachVorne({
        ...alt,
        nachrichten: [...alt.nachrichten, nachricht],
        gelesenBis: nachricht.id,
      });
      return this.loeseAuf(nachricht);
    });
  }

  gelesen(unterhaltungId: string, nachrichtId: string): Observable<void> {
    return antwort(() => {
      const alt = this.finde(unterhaltungId);
      this.store.unterhaltungen.update((alle) =>
        alle.map((u) => (u === alt ? { ...alt, gelesenBis: nachrichtId } : u)),
      );
    });
  }

  beginnen(personen: string[], name: string): Observable<Unterhaltung> {
    return antwort(() => {
      const direkt = personen.length === 1;
      const vorhanden = this.meine().find(
        (u) => direkt && u.art === 'direkt' && u.personen.includes(personen[0]),
      );
      if (vorhanden) return this.zeige(vorhanden);
      const neu: MockUnterhaltung = {
        id: crypto.randomUUID(),
        art: direkt ? 'direkt' : 'gruppe',
        name: direkt ? '' : name,
        personen: [this.ich(), ...personen],
        nachrichten: [],
        gelesenBis: null,
      };
      this.nachVorne(neu);
      return this.zeige(neu);
    });
  }

  private ich(): string {
    return this.sitzung()?.name ?? '';
  }

  private meine(): MockUnterhaltung[] {
    return this.store.unterhaltungen().filter((u) => u.personen.includes(this.ich()));
  }

  private finde(id: string): MockUnterhaltung {
    const unterhaltung = this.meine().find((u) => u.id === id);
    if (!unterhaltung) throw new Error(`Unterhaltung ${id} gibt es nicht.`);
    return unterhaltung;
  }

  private nachVorne(neu: MockUnterhaltung): void {
    this.store.unterhaltungen.update((alle) => [neu, ...alle.filter((u) => u.id !== neu.id)]);
  }

  private verlauf = (u: MockUnterhaltung): MockNachricht[] =>
    u.nachrichten.filter((n) => !istAbgelaufen(n.datum));

  private zeige(u: MockUnterhaltung): Unterhaltung {
    const { id, art, name, personen } = u;
    const verlauf = this.verlauf(u);
    const letzte = verlauf.at(-1);
    const neue = verlauf.slice(verlauf.findIndex((n) => n.id === u.gelesenBis) + 1);
    return {
      id,
      art,
      name,
      personen,
      ungelesen: neue.filter((n) => n.von !== this.ich()).length,
      letzte: letzte ? this.loeseAuf(letzte) : null,
    };
  }

  /** Setzt ein, wie das Mitglied und der Termin jetzt heißen. Gelöschte sind null. */
  private loeseAuf(n: MockNachricht): Nachricht {
    const verweise = n.verweise.map(({ art, id }): Verweis => {
      if (art === 'termin') {
        return { art, id, termin: this.store.termine().find((t) => t.id === id) ?? null };
      }
      const akte = this.store.finde(id);
      return { art, id, name: akte ? memberName(akte.member) : null };
    });
    return { ...n, verweise };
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
  { provide: LeistungService, useClass: MockLeistungService },
  { provide: DienstplanService, useClass: MockDienstplanService },
  { provide: TerminService, useClass: MockTerminService },
  { provide: NachrichtenService, useClass: MockNachrichtenService },
  { provide: StatsService, useClass: MockStatsService },
  { provide: ReportService, useClass: MockReportService },
];
