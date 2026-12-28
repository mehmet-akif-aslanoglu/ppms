import {
  Injectable,
  Injector,
  Provider,
  inject,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { EMPTY, Observable, defer, of, switchMap } from 'rxjs';
import { MeldungService } from '../../shared/meldung';
import { formatAdresse, kontaktWerte } from '../antrag';
import { markeNachZahlung, mitDezember } from '../beitraege';
import { jahrVon, liegtZwischen, sortierwert } from '../datum';
import { DEMO_LOGIN } from '../demo';
import { heute, jetzt } from '../heute';
import {
  Anwesenheit,
  Aufgabe,
  Berater,
  Datei,
  DateiAngaben,
  Dienst,
  GeloeschteDatei,
  GruppenAngaben,
  KontaktArt,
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
  Ordner,
  OrdnerAngaben,
  NeuerTermin,
  Note,
  NeuesMitglied,
  Payment,
  Sperre,
  StammdatenAenderung,
  Tagesplan,
  Teammitglied,
  Termin,
  Unterhaltung,
  Vereinsangaben,
  Verweis,
  memberKey,
  memberName,
} from '../models';
import {
  Anmeldung,
  AufgabenService,
  AuthService,
  DateienService,
  ErledigteAufgaben,
  DienstplanService,
  LeistungService,
  MemberListe,
  MemberService,
  MitgliedZeile,
  NachrichtenService,
  PRO_SEITE,
  ReportService,
  Sitzung,
  VereinService,
  Statistik,
  StatsService,
  TerminService,
  ZahlungsZeile,
} from '../services';
import { istAbgelaufen } from '../nachrichten';
import {
  MemberFilter,
  NEUESTE_NUMMER,
  Sortierfeld,
  Sortierung,
  passtZuFilter,
  passtZurSuche,
} from '../suche';
import { hatBegonnen, istFrei, plusTage } from '../termine';
import { MockNachricht, MockUnterhaltung } from './beispielnachrichten';
import { PERSONEN } from './beispielpersonen';
import { MockStore } from './mock-store';

/** Führt die Arbeit wie ein HTTP-Aufruf erst beim Abonnieren aus. */
export const antwort = <T>(arbeit: () => T): Observable<T> => defer(() => of(arbeit()));

// ---------- Anmeldung ----------

const SITZUNG = 'ppms.sitzung';
/** Die Demo darf alles, was es in ihr gibt. Zugänge gibt es dort nicht. */
const RECHTE = [
  'mitglieder',
  'mitglied_loeschen',
  'name_aendern',
  'aufgaben',
  'dateien',
  'fremdes_loeschen',
  'termine',
  'dienstplan',
  'leistungen',
  'nachrichten',
  'statistik',
  'export',
];

const demoSitzung = (name: string, rolle: string): Sitzung => ({
  id: PERSONEN.find((p) => p.name === name)?.id ?? '',
  name,
  rolle,
  rechte: RECHTE,
});

/** Keine echte Anmeldung, nur für die Demo. */
@Injectable()
export class MockAuthService extends AuthService {
  private readonly _sitzung = signal(liesSitzung());
  readonly sitzung = this._sitzung.asReadonly();

  /** Die Demo kommt ohne Code aus. */
  login(benutzername: string, passwort: string): Observable<Anmeldung> {
    return antwort(() => {
      const passt =
        benutzername.trim() === DEMO_LOGIN.benutzername && passwort === DEMO_LOGIN.passwort;
      if (!passt) return 'falsch';
      const sitzung = demoSitzung('Defne Duru', 'Beraterin');
      localStorage.setItem(SITZUNG, JSON.stringify(sitzung));
      this._sitzung.set(sitzung);
      return 'angemeldet';
    });
  }

  codeEinloesen(): Observable<'falsch'> {
    return of('falsch');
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
    // Ältere gespeicherte Sitzungen haben noch keine id und keine Rechte.
    return typeof sitzung?.name === 'string' ? demoSitzung(sitzung.name, sitzung.rolle) : null;
  } catch {
    return null; // Unlesbarer Eintrag: wie nicht angemeldet.
  }
}

// ---------- Mitglieder ----------

/** Neueste zuerst. Dieselbe laufende Nummer kann in zwei Jahren vorkommen. */
export const nachNummer = (a: Member, b: Member): number => b.year - a.year || b.num - a.num;

/** Der zweite Wert zählt bei Gleichstand. */
const WERTE: Record<Exclude<Sortierfeld, 'nr'>, (m: Member) => string[]> = {
  nachname: (m) => [m.nachname, m.vorname],
  vorname: (m) => [m.vorname, m.nachname],
  geburt: (m) => [sortierwert(m.geburt)],
  ort: (m) => [m.ort, m.plz],
  status: (m) => [m.status],
};

/** Wie am Server: Leere Angaben stehen immer am Ende, zuletzt zählt die neueste Nummer. */
function sortiere(mitglieder: Member[], { feld, absteigend }: Sortierung): Member[] {
  const richtung = absteigend ? -1 : 1;
  if (feld === 'nr') return mitglieder.sort((a, b) => nachNummer(b, a) * richtung);
  const vergleiche = (a = '', b = ''): number =>
    a && b ? a.localeCompare(b, 'de') : Number(!a) - Number(!b);
  return mitglieder.sort((a, b) => {
    const [erstesA, zweitesA] = WERTE[feld](a);
    const [erstesB, zweitesB] = WERTE[feld](b);
    const erstes = vergleiche(erstesA, erstesB) * (erstesA && erstesB ? richtung : 1);
    return erstes || vergleiche(zweitesA, zweitesB) || nachNummer(a, b);
  });
}

export const neuesteZuerst = (a: { datum: string }, b: { datum: string }): number =>
  sortierwert(b.datum).localeCompare(sortierwert(a.datum));

@Injectable()
export class MockMemberService extends MemberService {
  private readonly store = inject(MockStore);
  private readonly auth = inject(AuthService);

  /** Pro Benutzer die geöffneten Akten, die neueste zuerst. Nur im Speicher, nach dem Neuladen leer. */
  private readonly geoeffnet = new Map<string, string[]>();

  list(filter: MemberFilter, seite: number, sortierung = NEUESTE_NUMMER): Observable<MemberListe> {
    return antwort(() => {
      const alle = sortiere(
        this.finde((m) => passtZuFilter(m, filter)),
        sortierung,
      );
      const da = Math.max(1, Math.min(seite, Math.ceil(alle.length / PRO_SEITE)));
      return {
        treffer: alle.slice((da - 1) * PRO_SEITE, da * PRO_SEITE),
        anzahl: alle.length,
        seite: da,
        gesamt: this.store.gesamt(),
      };
    });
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

  berater(): Observable<Teammitglied[]> {
    // In der Demo gibt es keine Seite „Zugänge“, dort beraten alle.
    return antwort(() => aktive(this.store).map((p) => ({ ...p, imDienstplan: true })));
  }

  create(neu: NeuesMitglied): Observable<MemberAkte> {
    return antwort(() => {
      const kontakt = (art: KontaktArt): string => kontaktWerte(neu.kontakte, art);
      const { titel, geschlecht, staatsangehoerigkeit, herkunft } = neu;
      const eintritt = { year: jahrVon(heute()), seit: heute() };

      return this.store.hinzufuegen({
        member: {
          ...eintritt,
          num: this.store.naechsteNummer,
          vorname: neu.vorname.trim(),
          nachname: neu.nachname.trim(),
          geburt: neu.geburt,
          svn: neu.svn,
          plz: neu.plz.trim(),
          ort: neu.ort.trim(),
          // Nur das Jahr der Zahlung bekommt eine Marke, alle anderen bleiben offen.
          marks: neu.zahlung
            ? mitDezember(
                { ...eintritt, beratungen: [] },
                { [neu.zahlung.jahr]: markeNachZahlung([neu.zahlung], neu.zahlung.jahr) },
                [neu.zahlung],
              )
            : {},
          status: 'Aktiv',
        },
        detail: {
          beratungen: [],
          payments: neu.zahlung ? [neu.zahlung] : [],
          notes: [],
          docs: [],
          sperrliste: [],
          survey: neu.quelle,
          titel: titel.trim(),
          geschlecht,
          staatsangehoerigkeit,
          herkunft,
          adresse: formatAdresse(neu),
          mobil: kontakt('Mobil'),
          festnetz: kontakt('Festnetz'),
          arbeit: kontakt('Arbeit'),
          email: kontakt('E-Mail'),
          sprache: kontakt('Sprache'),
          dienstgeber: neu.dienstgeber.trim(),
          dienstgeberAdresse: neu.dienstgeberAdresse.trim(),
          dienstgeberTelefon: neu.dienstgeberTelefon.trim(),
          partnerLabel: 'Partner:in',
          partner: '',
          kinder: '',
          angelegtVon: this.auth.sitzung()?.name ?? '',
          datenPruefen: false,
          aufnahme: { antragUnterschrieben: false },
        },
      });
    });
  }

  antragAblegen(
    key: string,
    antragUnterschrieben: boolean,
    datei: File | null,
  ): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({
      member,
      detail: {
        ...detail,
        docs: datei ? [{ name: datei.name, datum: heute() }, ...detail.docs] : detail.docs,
        aufnahme: detail.aufnahme && { ...detail.aufnahme, antragUnterschrieben },
      },
    }));
  }

  dokumentAblegen(key: string, datei: File): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({
      member,
      detail: { ...detail, docs: [{ name: datei.name, datum: heute() }, ...detail.docs] },
    }));
  }

  /** In der Demo gibt es keine Dateien zum Abrufen. */
  dokumentAdresse(): null {
    return null;
  }

  addBeratung(key: string, beratung: NeueBeratung): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => {
      const { beraterId, ...werte } = beratung;
      const neu = {
        ...werte,
        berater: this.store.personName(beraterId),
        id: crypto.randomUUID(),
        datum: heute(),
        attachment: false,
      };
      return { member, detail: { ...detail, beratungen: [neu, ...detail.beratungen] } };
    });
  }

  addPayment(key: string, zahlung: Payment): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => {
      const payments = [...detail.payments, zahlung].sort(neuesteZuerst);
      const marke = markeNachZahlung(payments, zahlung.jahr);
      return {
        member: {
          ...member,
          marks: mitDezember(
            { ...member, beratungen: detail.beratungen },
            { ...member.marks, [zahlung.jahr]: marke },
            payments,
          ),
        },
        detail: { ...detail, payments },
      };
    });
  }

  setStatus(key: string, status: MemberStatus): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({ member: { ...member, status }, detail }));
  }

  updateStammdaten(
    key: string,
    _vorher: StammdatenAenderung,
    neu: StammdatenAenderung,
  ): Observable<MemberAkte> {
    return this.aendern(key, (akte) => {
      const { vorname, nachname, geburt, ...stammdaten } = neu;
      const { detail } = akte;
      const member = {
        ...akte.member,
        vorname: vorname ?? akte.member.vorname,
        nachname: nachname ?? akte.member.nachname,
        geburt: geburt ?? akte.member.geburt,
      };
      // Der Wohnort in der Mitgliederliste folgt der Adresse, z. B. „…, 1100 Wien“.
      const wohnort = /,\s*(\d{4,5})\s+([^,]+)/.exec(stammdaten.adresse);
      return {
        member: wohnort ? { ...member, plz: wohnort[1], ort: wohnort[2].trim() } : member,
        detail: { ...detail, ...stammdaten },
      };
    });
  }

  datenGeprueft(key: string, angaben: Personenangaben): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({
      member: { ...member, ...angaben },
      detail: { ...detail, datenPruefen: false },
    }));
  }

  notizAnlegen(key: string, text: string): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({
      member,
      detail: { ...detail, notes: [this.eintrag(text), ...detail.notes] },
    }));
  }

  notizAendern(key: string, { id }: Note, text: string): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({
      member,
      detail: { ...detail, notes: detail.notes.map((n) => (n.id === id ? { ...n, text } : n)) },
    }));
  }

  notizLoeschen(key: string, id: string): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({
      member,
      detail: { ...detail, notes: detail.notes.filter((n) => n.id !== id) },
    }));
  }

  sperren(key: string, grund: string): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => {
      const neu = { ...this.eintrag(grund), aufgehobenAm: '', aufgehobenVon: '' };
      return { member, detail: { ...detail, sperrliste: [neu, ...detail.sperrliste] } };
    });
  }

  sperreAufheben(key: string, id: string): Observable<MemberAkte> {
    const aufgehoben = { aufgehobenAm: heute(), aufgehobenVon: this.benutzer() };
    return this.aendern(key, ({ member, detail }) => ({
      member,
      detail: {
        ...detail,
        sperrliste: detail.sperrliste.map((s) =>
          s.id === id && !s.aufgehobenAm ? { ...s, ...aufgehoben } : s,
        ),
      },
    }));
  }

  istGesperrt(key: string): Observable<boolean> {
    return antwort(
      () => this.store.finde(key)?.detail.sperrliste.some((s) => !s.aufgehobenAm) ?? false,
    );
  }

  remove(key: string): Observable<void> {
    return antwort(() => this.store.loeschen(key));
  }

  private benutzer(): string {
    return this.auth.sitzung()?.name ?? '';
  }

  private eintrag(text: string): Note {
    return { id: crypto.randomUUID(), datum: heute(), autor: this.benutzer(), text };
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

// ---------- Aufgaben ----------

/** Ohne Datum ans Ende. */
const faelligkeit = (a: Aufgabe): string => (a.bis ? sortierwert(a.bis) : '9');

@Injectable()
export class MockAufgabenService extends AufgabenService {
  private readonly store = inject(MockStore);
  private readonly auth = inject(AuthService);

  offene(): Observable<Aufgabe[]> {
    return antwort(() =>
      this.store
        .aufgaben()
        .filter((a) => !a.erledigtAm)
        .sort(
          (a, b) =>
            faelligkeit(a).localeCompare(faelligkeit(b)) ||
            sortierwert(a.angelegtAm).localeCompare(sortierwert(b.angelegtAm)),
        )
        .map((a) => this.zeige(a)),
    );
  }

  erledigte(seite: number): Observable<ErledigteAufgaben> {
    return antwort(() => {
      // Im Speicher steht die zuletzt abgehakte vorne.
      const alle = this.store.aufgaben().filter((a) => a.erledigtAm);
      const da = Math.max(1, Math.min(seite, Math.ceil(alle.length / PRO_SEITE)));
      return {
        aufgaben: alle.slice((da - 1) * PRO_SEITE, da * PRO_SEITE).map((a) => this.zeige(a)),
        anzahl: alle.length,
        seite: da,
      };
    });
  }

  create(neu: NeueAufgabe): Observable<Aufgabe> {
    return antwort(() => {
      const aufgabe: Aufgabe = {
        ...this.werte(neu),
        id: crypto.randomUUID(),
        mitglied: '',
        angelegtVonId: this.auth.sitzung()?.id ?? '',
        angelegtVon: this.ich(),
        angelegtAm: heute(),
        erledigtVon: '',
        erledigtAm: '',
      };
      this.store.aufgaben.update((alle) => [...alle, aufgabe]);
      return this.zeige(aufgabe);
    });
  }

  update(id: string, aufgabe: NeueAufgabe): Observable<Aufgabe> {
    return antwort(() => {
      const neu = { ...this.finde(id), ...this.werte(aufgabe) };
      this.store.aufgaben.update((alle) => alle.map((a) => (a.id === id ? neu : a)));
      return this.zeige(neu);
    });
  }

  erledigen(id: string, erledigt: boolean): Observable<Aufgabe> {
    return antwort(() => {
      const alt = this.finde(id);
      // Nochmaliges Abhaken ändert nichts, es bleibt die erste Person.
      if (erledigt === !!alt.erledigtAm) return this.zeige(alt);
      const neu = {
        ...alt,
        erledigtVon: erledigt ? this.ich() : '',
        erledigtAm: erledigt ? heute() : '',
      };
      this.store.aufgaben.update((alle) => [neu, ...alle.filter((a) => a.id !== id)]);
      return this.zeige(neu);
    });
  }

  remove(id: string): Observable<void> {
    return antwort(() => this.store.aufgaben.update((alle) => alle.filter((a) => a.id !== id)));
  }

  private werte(neu: NeueAufgabe): NeueAufgabe & { fuer: string } {
    return { ...neu, fuer: this.store.personName(neu.fuerId) };
  }

  /** Der Name des Mitglieds ist immer der heutige. */
  private zeige(a: Aufgabe): Aufgabe {
    const akte = this.store.finde(a.mitgliedNr);
    return { ...a, mitglied: akte ? memberName(akte.member) : '' };
  }

  private finde(id: string): Aufgabe {
    const aufgabe = this.store.aufgaben().find((a) => a.id === id);
    if (!aufgabe) throw new Error(`Aufgabe ${id} gibt es nicht.`);
    return aufgabe;
  }

  private ich(): string {
    return this.auth.sitzung()?.name ?? '';
  }
}

// ---------- Dateien ----------

/** Die Demo der Dateien (mock-dateien.ts) wird erst geladen, wenn man sie braucht. */
@Injectable()
export class MockDateienService extends DateienService {
  private readonly injector = inject(Injector);
  private geladen?: DateienService;
  private laedt?: Promise<DateienService>;

  private mit<T>(tun: (dienst: DateienService) => Observable<T>): Observable<T> {
    return defer(
      () =>
        (this.laedt ??= import('./mock-dateien').then(
          (m) => (this.geladen = runInInjectionContext(this.injector, () => new m.DateienDemo())),
        )),
    ).pipe(switchMap(tun));
  }

  ordner(): Observable<Ordner[]> {
    return this.mit((d) => d.ordner());
  }

  ordnerAnlegen(neu: OrdnerAngaben): Observable<Ordner> {
    return this.mit((d) => d.ordnerAnlegen(neu));
  }

  ordnerAendern(id: string, angaben: OrdnerAngaben): Observable<Ordner> {
    return this.mit((d) => d.ordnerAendern(id, angaben));
  }

  ordnerLoeschen(id: string): Observable<void> {
    return this.mit((d) => d.ordnerLoeschen(id));
  }

  dateien(ordnerId: string, suche: string): Observable<Datei[]> {
    return this.mit((d) => d.dateien(ordnerId, suche));
  }

  hochladen(ordnerId: string, datei: File): Observable<Datei> {
    return this.mit((d) => d.hochladen(ordnerId, datei));
  }

  /** Erst möglich, wenn eine Liste da ist, und dann ist auch die Demo geladen. */
  dateiAdresse(id: string): string | null {
    return this.geladen?.dateiAdresse(id) ?? null;
  }

  aendern(id: string, angaben: DateiAngaben): Observable<Datei> {
    return this.mit((d) => d.aendern(id, angaben));
  }

  loeschen(id: string): Observable<void> {
    return this.mit((d) => d.loeschen(id));
  }

  papierkorb(): Observable<GeloeschteDatei[]> {
    return this.mit((d) => d.papierkorb());
  }

  wiederherstellen(id: string): Observable<Datei> {
    return this.mit((d) => d.wiederherstellen(id));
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

  update({ id }: Leistung, werte: NeueLeistung): Observable<Leistung> {
    return antwort(() => {
      const leistung = { ...werte, id };
      this.store.leistungen.update((alle) => alle.map((l) => (l.id === id ? leistung : l)));
      return leistung;
    });
  }
}

@Injectable()
export class MockVereinService extends VereinService {
  angaben(): Observable<Vereinsangaben> {
    return antwort(() => ({
      datenschutzPerson: 'Frau Defne Duru',
      datenschutzEmail: 'datenschutz@example.com',
    }));
  }
}

/** Was der Server bei einer abgelehnten Anfrage tut: Meldung zeigen, ohne Wert enden. */
const abgelehnt = (meldung: MeldungService, text: string): Observable<never> => {
  meldung.zeige(text, 'hinweis');
  return EMPTY;
};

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

  /** In der Demo gibt es nur eine Person, `vorher` braucht es hier nicht. */
  setzeDienst(datum: string, _vorher: Dienst | null, neu: Dienst | null): Observable<boolean> {
    return antwort(() => {
      // Vergangene Tage lassen sich weder eintragen noch leeren.
      if (istVorbei(datum)) return false;
      this.store.dienste.update(({ [datum]: _, ...andere }) =>
        neu ? { ...andere, [datum]: neu } : andere,
      );
      return true;
    });
  }

  sperreAnlegen(neu: NeueSperre): Observable<Sperre> {
    return antwort(() => {
      const sperre = { ...neu, id: crypto.randomUUID() };
      this.store.sperren.update((alle) => [...alle, sperre]);
      return sperre;
    });
  }

  sperreAendern({ id }: Sperre, werte: NeueSperre): Observable<Sperre> {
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

const istVorbei = (datum: string): boolean => sortierwert(datum) < sortierwert(heute());

const alsBerater = ({ id, name }: Berater): Berater => ({ id, name });

const aktive = (store: MockStore): Berater[] =>
  store
    .personen()
    .filter((p) => p.aktiv)
    .map(alsBerater);

/** Vergangene Tage zeigen alle, die eingetragen waren, ab heute zählen nur Aktive. */
function tagesplan(store: MockStore, datum: string): Tagesplan {
  const dienst = store.dienste()[datum];
  const sichtbar = istVorbei(datum) ? store.personen().map(alsBerater) : aktive(store);
  const anwesend = dienst ? sichtbar.filter((p) => dienst.anwesend.includes(p.id)) : aktive(store);
  const rezeption = anwesend.find((p) => p.id === dienst?.rezeptionId);
  return {
    datum,
    eingetragen: !!dienst,
    anwesend,
    rezeptionId: rezeption?.id ?? '',
    sperren: store.sperren().filter((s) => liegtZwischen(datum, s.von, s.bis)),
  };
}

const zeitpunkt = (t: Termin): string => sortierwert(t.datum) + t.von;

@Injectable()
export class MockTerminService extends TerminService {
  private readonly store = inject(MockStore);
  private readonly meldung = inject(MeldungService);

  list(von: string, bis: string, mitAbgesagten = false): Observable<Termin[]> {
    return antwort(() =>
      this.store
        .termine()
        .filter(
          (t) => (mitAbgesagten || t.status === 'Geplant') && liegtZwischen(t.datum, von, bis),
        )
        .sort((a, b) => zeitpunkt(a).localeCompare(zeitpunkt(b)))
        .map((t) => this.zeige(t)),
    );
  }

  vonMitglied(key: string): Observable<Termin[]> {
    return antwort(() =>
      this.store
        .termine()
        .filter((t) => t.mitgliedNr === key)
        .sort((a, b) => zeitpunkt(b).localeCompare(zeitpunkt(a)))
        .map((t) => this.zeige(t)),
    );
  }

  create(neu: NeuerTermin): Observable<Termin | null> {
    return antwort(() => {
      if (!this.istFrei(neu)) return null;
      const termin = this.zeige({
        ...this.werte(neu),
        id: crypto.randomUUID(),
        berater: '',
        status: 'Geplant',
        anwesenheit: '',
      });
      this.store.termine.update((alle) => [...alle, termin]);
      return termin;
    });
  }

  update({ id }: Termin, werte: NeuerTermin): Observable<Termin | null> {
    return defer(() => {
      const alt = this.finde(id);
      if (alt.status === 'Abgesagt') {
        const text =
          'Jemand hat das inzwischen geändert. Bitte abbrechen und noch einmal bearbeiten.';
        return abgelehnt(this.meldung, text);
      }
      const bleibt =
        alt.datum === werte.datum &&
        alt.von === werte.von &&
        alt.dauer === werte.dauer &&
        alt.beraterId === werte.beraterId;
      if (!bleibt && !this.istFrei(werte, id)) return of(null);
      // Auf später verschoben, ist noch offen, ob jemand kommt.
      const anwesenheit = hatBegonnen(werte) ? alt.anwesenheit : '';
      return of(this.ersetze(alt, { ...this.werte(werte), anwesenheit }));
    });
  }

  absagen({ id }: Termin): Observable<Termin | null> {
    return antwort(() => this.ersetze(this.finde(id), { status: 'Abgesagt', anwesenheit: '' }));
  }

  setAnwesenheit({ id }: Termin, anwesenheit: Anwesenheit | ''): Observable<Termin | null> {
    return antwort(() => {
      const alt = this.finde(id);
      return alt.status === 'Geplant' && hatBegonnen(alt)
        ? this.ersetze(alt, { anwesenheit })
        : null;
    });
  }

  /** Bei Mitgliedern zählen Name und Telefon aus der Anfrage nicht. */
  private werte(neu: NeuerTermin): NeuerTermin {
    return neu.mitgliedNr ? { ...neu, telefon: '' } : neu;
  }

  /** Die Namen sind immer die heutigen. */
  private zeige(t: Termin): Termin {
    const akte = this.store.finde(t.mitgliedNr);
    return {
      ...t,
      name: akte ? memberName(akte.member) : t.name,
      berater: this.store.personName(t.beraterId),
    };
  }

  private istFrei(neu: NeuerTermin, eigeneId?: string): boolean {
    const andere = this.store
      .termine()
      .filter((t) => t.id !== eigeneId && t.status === 'Geplant' && t.datum === neu.datum);
    return istFrei(neu, andere, tagesplan(this.store, neu.datum));
  }

  private finde(id: string): Termin {
    const termin = this.store.termine().find((t) => t.id === id);
    if (!termin) throw new Error(`Termin ${id} gibt es nicht.`);
    return termin;
  }

  private ersetze(alt: Termin, werte: Partial<Termin>): Termin {
    const neu = this.zeige({ ...alt, ...werte });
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

  nachrichten(unterhaltungId: string, anzahl: number): Observable<Nachrichtenliste> {
    return antwort(() => {
      const verlauf = this.verlauf(this.finde(unterhaltungId));
      return {
        nachrichten: verlauf.slice(-anzahl).map((n) => this.loeseAuf(n)),
        weitere: verlauf.length > anzahl,
      };
    });
  }

  senden(unterhaltungId: string, neu: NeueNachricht): Observable<Nachricht> {
    return antwort(() => {
      const alt = this.finde(unterhaltungId);
      const nachricht: MockNachricht = {
        ...neu,
        id: crypto.randomUUID(),
        vonId: this.ich(),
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
    return antwort(() => this.ersetze({ ...this.finde(unterhaltungId), gelesenBis: nachrichtId }));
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
        angelegtVonId: direkt ? '' : this.ich(),
        nachrichten: [],
        gelesenBis: null,
      };
      this.nachVorne(neu);
      return this.zeige(neu);
    });
  }

  /** In der Demo gibt es nur eine Person, `vorher` ist deshalb nie veraltet. */
  aendern(
    unterhaltungId: string,
    vorher: GruppenAngaben,
    neu: GruppenAngaben,
  ): Observable<Unterhaltung> {
    return antwort(() => {
      const bisher = this.finde(unterhaltungId);
      // Wie am Server: Personen hinzufügen dürfen alle in der Gruppe.
      const nurDazu =
        neu.name === vorher.name && vorher.personen.every((id) => neu.personen.includes(id));
      if (bisher.art !== 'gruppe' || !(nurDazu || this.zeige(bisher).darfAendern)) {
        throw new Error('Das darf nur, wer die Gruppe angelegt hat.');
      }
      const gruppe = { ...bisher, ...neu };
      this.ersetze(gruppe);
      return this.zeige(gruppe);
    });
  }

  loeschen(nachrichtId: string): Observable<void> {
    return antwort(() => {
      for (const u of this.meine()) {
        const i = u.nachrichten.findIndex((n) => n.id === nachrichtId && n.vonId === this.ich());
        if (i < 0) continue;
        this.ersetze({
          ...u,
          nachrichten: u.nachrichten.filter((_, j) => j !== i),
          // Sonst gälte alles davor wieder als ungelesen.
          gelesenBis:
            u.gelesenBis === nachrichtId ? (u.nachrichten[i - 1]?.id ?? null) : u.gelesenBis,
        });
      }
    });
  }

  private ich(): string {
    return this.sitzung()?.id ?? '';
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

  /** An derselben Stelle der Liste. */
  private ersetze(neu: MockUnterhaltung): void {
    this.store.unterhaltungen.update((alle) => alle.map((u) => (u.id === neu.id ? neu : u)));
  }

  private verlauf = (u: MockUnterhaltung): MockNachricht[] =>
    u.nachrichten.filter((n) => !istAbgelaufen(n.datum));

  private zeige(u: MockUnterhaltung): Unterhaltung {
    const { id, art, name, angelegtVonId } = u;
    const verlauf = this.verlauf(u);
    const letzte = verlauf.at(-1);
    const neue = verlauf.slice(verlauf.findIndex((n) => n.id === u.gelesenBis) + 1);
    // Wer nicht mehr aktiv ist, bleibt nur in Direktnachrichten stehen.
    const personen = this.store
      .personen()
      .filter((p) => u.personen.includes(p.id) && (p.aktiv || art === 'direkt'))
      .map(alsBerater)
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    return {
      id,
      art,
      name,
      personen,
      darfAendern: art === 'gruppe' && angelegtVonId === this.ich(),
      ungelesen: neue.filter((n) => n.vonId !== this.ich()).length,
      letzte: letzte ? this.loeseAuf(letzte) : null,
    };
  }

  /** Setzt ein, wie die Person, das Mitglied und der Termin jetzt heißen. Gelöschte sind null. */
  private loeseAuf(n: MockNachricht): Nachricht {
    const verweise = n.verweise.map(({ art, id }): Verweis => {
      if (art === 'termin') {
        const termin = this.store.termine().find((t) => t.id === id) ?? null;
        return { art, id: termin ? id : '', termin };
      }
      const akte = this.store.finde(id);
      return { art, id, name: akte ? memberName(akte.member) : null };
    });
    return { ...n, von: this.store.personName(n.vonId), verweise };
  }
}

// ---------- Übersicht und Berichte ----------

/** Die Zahlen und Listen (mock-zahlen.ts) werden erst geladen, wenn man sie braucht. */
function zahlen<T>(tun: (modul: typeof import('./mock-zahlen')) => Observable<T>): Observable<T> {
  return defer(() => import('./mock-zahlen')).pipe(switchMap(tun));
}

@Injectable()
export class MockStatsService extends StatsService {
  private readonly injector = inject(Injector);
  private geladen?: StatsService;

  overview(): Observable<Statistik> {
    return zahlen((m) =>
      (this.geladen ??= runInInjectionContext(this.injector, () => new m.StatsDemo())).overview(),
    );
  }
}

@Injectable()
export class MockReportService extends ReportService {
  private readonly injector = inject(Injector);
  private geladen?: ReportService;

  private mit<T>(tun: (dienst: ReportService) => Observable<T>): Observable<T> {
    return zahlen((m) =>
      tun((this.geladen ??= runInInjectionContext(this.injector, () => new m.ReportDemo()))),
    );
  }

  members(von: string, bis: string): Observable<MitgliedZeile[]> {
    return this.mit((d) => d.members(von, bis));
  }

  payments(von: string, bis: string): Observable<ZahlungsZeile[]> {
    return this.mit((d) => d.payments(von, bis));
  }
}

/** Die Beispiel-Dienste, nur für die Demo. */
export const provideMockServices = (): Provider[] => [
  { provide: AuthService, useClass: MockAuthService },
  { provide: AufgabenService, useClass: MockAufgabenService },
  { provide: DateienService, useClass: MockDateienService },
  { provide: MemberService, useClass: MockMemberService },
  { provide: LeistungService, useClass: MockLeistungService },
  { provide: VereinService, useClass: MockVereinService },
  { provide: DienstplanService, useClass: MockDienstplanService },
  { provide: TerminService, useClass: MockTerminService },
  { provide: NachrichtenService, useClass: MockNachrichtenService },
  { provide: StatsService, useClass: MockStatsService },
  { provide: ReportService, useClass: MockReportService },
];
