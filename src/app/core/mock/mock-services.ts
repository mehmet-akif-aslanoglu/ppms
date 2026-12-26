import {
  Injectable,
  Injector,
  Provider,
  inject,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { EMPTY, Observable, defaultIfEmpty, defer, map, of, switchMap } from 'rxjs';
import { MeldungService } from '../../shared/meldung';
import { formatAdresse, kontaktWerte } from '../antrag';
import { markeNachZahlung, mitDezember } from '../beitraege';
import { formatDatum, jahrVon, liegtZwischen, parseDatum, sortierwert } from '../datum';
import { DEMO_LOGIN } from '../demo';
import { heute, jetzt } from '../heute';
import {
  Aufgabe,
  Berater,
  CaseStatus,
  Datei,
  DateiAngaben,
  Dienst,
  Doc,
  GeloeschteDatei,
  Gruppe,
  KontaktArt,
  Leistung,
  Member,
  MemberAkte,
  MemberStatus,
  NeueAufgabe,
  NeueBeratung,
  Nachricht,
  Note,
  NeueLeistung,
  NeueNachricht,
  NeueSperre,
  Ordner,
  OrdnerAngaben,
  NeuerTermin,
  NeuesMitglied,
  Payment,
  Sperre,
  Stammdaten,
  TOPICS,
  Tagesplan,
  Termin,
  Unterhaltung,
  Vereinsangaben,
  Verlaufsteil,
  Verweis,
  memberKey,
  memberName,
} from '../models';
import {
  AufgabenService,
  AuthService,
  DateienService,
  ErledigteAufgaben,
  DienstplanService,
  Eintragsliste,
  LeistungService,
  MemberListe,
  MemberService,
  NachrichtenService,
  PRO_SEITE,
  ReportService,
  Sitzung,
  VereinService,
  Statistik,
  StatsService,
  TerminService,
  MitgliedsZeile,
  ZahlungsZeile,
} from '../services';
import { MAX_GRUPPENNAME, istAbgelaufen } from '../nachrichten';
import { MemberFilter, passtZuFilter, passtZurSuche } from '../suche';
import { istFrei, plusTage } from '../termine';
import { teileName } from '../dateien';
import { ART_COUNTS, COUNSELLOR_CHART, PERIODS, SOURCE_COUNTS, VORJAHR } from './beispieldaten';
import { MockNachricht, MockUnterhaltung } from './beispielnachrichten';
import { PERSONEN } from './beispielpersonen';
import { MockStore } from './mock-store';

/** Führt die Arbeit wie ein HTTP-Aufruf erst beim Abonnieren aus. */
const antwort = <T>(arbeit: () => T): Observable<T> => defer(() => of(arbeit()));

// ---------- Anmeldung ----------

const SITZUNG = 'ppms.sitzung';
/** Die Demo darf alles, was es in ihr gibt. Zugänge gibt es dort nicht. */
const RECHTE = [
  'mitglieder',
  'mitglied_loeschen',
  'aufgaben',
  'dateien',
  'fremdes_loeschen',
  'termine',
  'dienstplan',
  'leistungen',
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

  login(benutzername: string, passwort: string): Observable<boolean> {
    return antwort(() => {
      const passt =
        benutzername.trim() === DEMO_LOGIN.benutzername && passwort === DEMO_LOGIN.passwort;
      if (!passt) return false;
      const sitzung = demoSitzung('Defne Duru', 'Beraterin');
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
    // Ältere gespeicherte Sitzungen haben noch keine id und keine Rechte.
    return typeof sitzung?.name === 'string' ? demoSitzung(sitzung.name, sitzung.rolle) : null;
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

  list(filter: MemberFilter, seite: number): Observable<MemberListe> {
    return antwort(() => {
      const alle = this.finde((m) => passtZuFilter(m, filter));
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

  berater(): Observable<Berater[]> {
    return antwort(() => aktive(this.store));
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
                eintritt,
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
        docs: datei ? [this.neuesDokument(datei), ...detail.docs] : detail.docs,
        aufnahme: detail.aufnahme && { ...detail.aufnahme, antragUnterschrieben },
      },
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

  setBeratungStatus(key: string, id: string, status: CaseStatus): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({
      member,
      detail: {
        ...detail,
        beratungen: detail.beratungen.map((b) => (b.id === id ? { ...b, status } : b)),
      },
    }));
  }

  addAnhang(key: string, beratungId: string, datei: File): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => ({
      member,
      detail: {
        ...detail,
        docs: [this.neuesDokument(datei, beratungId), ...detail.docs],
        beratungen: detail.beratungen.map((b) =>
          b.id === beratungId ? { ...b, attachment: true } : b,
        ),
      },
    }));
  }

  addEintrag(key: string, liste: Eintragsliste, text: string): Observable<MemberAkte> {
    const sitzung = this.auth.sitzung();
    const neu: Note = {
      id: crypto.randomUUID(),
      datum: heute(),
      autorId: sitzung?.id ?? '',
      autor: sitzung?.name ?? '',
      text: text.trim(),
    };
    return this.aendereListe(key, liste, (eintraege) => [neu, ...eintraege]);
  }

  updateEintrag(
    key: string,
    liste: Eintragsliste,
    id: string,
    _vorher: string,
    neu: string,
  ): Observable<MemberAkte> {
    return this.aendereListe(key, liste, (eintraege) =>
      eintraege.map((e) => (e.id === id ? { ...e, text: neu.trim() } : e)),
    );
  }

  removeEintrag(key: string, liste: Eintragsliste, id: string): Observable<MemberAkte> {
    return this.aendereListe(key, liste, (eintraege) =>
      eintraege.filter((e) => {
        if (e.id !== id) return true;
        // Notizen löschen alle, die Sperrliste nur, wer den Eintrag angelegt hat oder Fremdes darf.
        if (liste === 'sperrliste') this.pruefeEigenes(e.autorId);
        return false;
      }),
    );
  }

  removeDokument(key: string, id: string): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => {
      const weg = detail.docs.find((d) => d.id === id);
      if (weg) this.pruefeEigenes(weg.hochgeladenVonId);
      const docs = detail.docs.filter((d) => d.id !== id);
      // War es der letzte Anhang, hat die Beratung keinen mehr.
      const beratungen = detail.beratungen.map((b) =>
        b.id === weg?.beratungId && !docs.some((d) => d.beratungId === b.id)
          ? { ...b, attachment: false }
          : b,
      );
      return { member, detail: { ...detail, docs, beratungen } };
    });
  }

  renameDokument(key: string, id: string, vorher: string, neu: string): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => {
      const alt = detail.docs.find((d) => d.id === id);
      if (!alt) throw new Error('Das gibt es nicht mehr.');
      this.pruefeEigenes(alt.hochgeladenVonId);
      const name = neu.trim();
      if (name !== alt.name) {
        if (alt.name !== vorher) throw new Error('Inzwischen geändert.');
        const endung = (datei: string) => teileName(datei)[1].toLowerCase();
        if (
          !name ||
          name.length > 200 ||
          /[/\\\p{Cc}]/u.test(name) ||
          endung(name) !== endung(vorher)
        ) {
          throw new Error('Ungültiger Name.');
        }
      }
      const docs = detail.docs.map((d) => (d === alt ? { ...d, name } : d));
      return { member, detail: { ...detail, docs } };
    });
  }

  addPayment(key: string, zahlung: Payment): Observable<MemberAkte> {
    return this.aendern(key, ({ member, detail }) => {
      const payments = [...detail.payments, zahlung].sort(neuesteZuerst);
      const marke = markeNachZahlung(payments, zahlung.jahr);
      return {
        member: {
          ...member,
          marks: mitDezember(member, { ...member.marks, [zahlung.jahr]: marke }, payments),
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
    _vorher: Stammdaten,
    stammdaten: Stammdaten,
  ): Observable<MemberAkte> {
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

  private neuesDokument(datei: File, beratungId = ''): Doc {
    return {
      id: crypto.randomUUID(),
      name: datei.name,
      datum: heute(),
      beratungId,
      hochgeladenVonId: this.auth.sitzung()?.id ?? '',
    };
  }

  private pruefeEigenes(personId: string): void {
    const sitzung = this.auth.sitzung();
    if (sitzung?.id !== personId && !sitzung?.rechte.includes('fremdes_loeschen')) {
      throw new Error('Das ist nicht erlaubt.');
    }
  }

  private aendereListe(
    key: string,
    liste: Eintragsliste,
    aendere: (eintraege: Note[]) => Note[],
  ): Observable<MemberAkte> {
    const feld = liste === 'notizen' ? 'notes' : 'sperrliste';
    return this.aendern(key, ({ member, detail }) => ({
      member,
      detail: { ...detail, [feld]: aendere(detail[feld]) },
    }));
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
      return of(bleibt || this.istFrei(werte, id) ? this.ersetze(alt, this.werte(werte)) : null);
    });
  }

  absagen({ id }: Termin): Observable<Termin | null> {
    return antwort(() => this.ersetze(this.finde(id), { status: 'Abgesagt' }));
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
    // Wie am Server nach der letzten Nachricht, die man sieht, sonst nach dem Anlegen.
    const zeit = (u: MockUnterhaltung): string => {
      const letzte = this.verlauf(u).at(-1);
      return letzte ? sortierwert(letzte.datum) + letzte.zeit : u.angelegt;
    };
    return antwort(() =>
      this.meine()
        .sort((a, b) => zeit(b).localeCompare(zeit(a)))
        .map((u) => this.zeige(u)),
    );
  }

  nachrichten(unterhaltungId: string, anzahl: number): Observable<Verlaufsteil> {
    return antwort(() => {
      const verlauf = this.verlauf(this.finde(unterhaltungId));
      return {
        nachrichten: verlauf.slice(-anzahl).map((n) => this.loeseAuf(n)),
        mehr: verlauf.length > anzahl,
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
      this.nachVorne({ ...alt, nachrichten: [...alt.nachrichten, nachricht] });
      return this.loeseAuf(nachricht);
    });
  }

  gelesen(unterhaltungId: string, nachrichtId: string): Observable<void> {
    return antwort(() => {
      const alt = this.finde(unterhaltungId);
      const stelle = (id?: string) => alt.nachrichten.findIndex((n) => n.id === id);
      // Nie zurück.
      if (stelle(nachrichtId) > stelle(alt.gelesen[this.ich()])) {
        this.ersetze({ ...alt, gelesen: { ...alt.gelesen, [this.ich()]: nachrichtId } });
      }
    });
  }

  beginnen(personenIds: string[], name: string): Observable<Unterhaltung> {
    return antwort(() => {
      const ich = this.ich();
      const direkt = personenIds.length === 1;
      this.pruefe(
        personenIds.length > 0 &&
          new Set(personenIds).size === personenIds.length &&
          personenIds.every((id) => id !== ich && this.aktiv(id)) &&
          (direkt || passtAlsName(name)),
      );
      const vorhanden = this.meine().find(
        (u) => direkt && u.art === 'direkt' && u.personenIds.includes(personenIds[0]),
      );
      if (vorhanden) return this.zeige(vorhanden);
      const neu: MockUnterhaltung = {
        id: crypto.randomUUID(),
        art: direkt ? 'direkt' : 'gruppe',
        name: direkt ? '' : name.trim(),
        angelegtVonId: direkt ? '' : ich,
        personenIds: [ich, ...personenIds],
        nachrichten: [],
        angelegt: sortierwert(heute()) + jetzt(),
        gelesen: {},
        verborgen: {},
      };
      this.nachVorne(neu);
      return this.zeige(neu);
    });
  }

  gruppeAendern(
    id: string,
    vorher: Gruppe,
    neu: Gruppe,
    freigeben: boolean,
  ): Observable<Unterhaltung> {
    return antwort(() => {
      const alt = this.finde(id);
      const ich = this.ich();
      this.pruefe(this.darfAendern(alt) && (!freigeben || alt.angelegtVonId === ich));
      // Gesperrte bleiben in der Gruppe und zählen beim Vergleichen nicht.
      const gesperrte = alt.personenIds.filter((p) => !this.aktiv(p));
      const ohneGesperrte = (ids: string[]) => ids.filter((p) => !gesperrte.includes(p));
      const gleich = (a: string[], b: string[]) =>
        a.length === b.length && a.every((p) => b.includes(p));

      const dabei = ohneGesperrte(alt.personenIds).filter((p) => p !== ich);
      const andere = ohneGesperrte(neu.personenIds);
      const name = neu.name.trim();
      this.pruefe(
        passtAlsName(name) &&
          (andere.length > 0 || !dabei.length) &&
          new Set(neu.personenIds).size === neu.personenIds.length &&
          andere.every((p) => p !== ich && this.aktiv(p)) &&
          (!dabei.includes(alt.angelegtVonId) || andere.includes(alt.angelegtVonId)),
      );
      if (name === alt.name && gleich(andere, dabei)) return this.zeige(alt);
      this.pruefe(vorher.name === alt.name && gleich(ohneGesperrte(vorher.personenIds), dabei));

      const dazu = andere.filter((p) => !dabei.includes(p));
      // Mit `freigeben` sehen Neue so viel wie man selbst, und nichts davon ist ungelesen.
      const versteckt = freigeben ? (alt.verborgen[ich] ?? []) : alt.nachrichten.map((n) => n.id);
      const letzte = alt.nachrichten.at(-1)?.id;
      const gelesen = { ...alt.gelesen };
      const verborgen = { ...alt.verborgen };
      for (const p of dazu) {
        verborgen[p] = versteckt;
        if (letzte) gelesen[p] = letzte;
      }
      const personenIds = [ich, ...andere, ...gesperrte];
      const gruppe = { ...alt, name, personenIds, gelesen, verborgen };
      this.ersetze(gruppe);
      return this.zeige(gruppe);
    });
  }

  verlassen(id: string): Observable<void> {
    return antwort(() => {
      const alt = this.finde(id);
      this.pruefe(alt.art === 'gruppe');
      const personenIds = alt.personenIds.filter((p) => p !== this.ich());
      if (personenIds.length) this.ersetze({ ...alt, personenIds });
      else this.store.unterhaltungen.update((alle) => alle.filter((u) => u.id !== id));
    });
  }

  loeschen(unterhaltungId: string, nachrichtId: string): Observable<void> {
    return antwort(() => {
      const alt = this.finde(unterhaltungId);
      const weg = this.verlauf(alt).find((n) => n.id === nachrichtId);
      this.pruefe(
        !!weg && (weg.vonId === this.ich() || (alt.art !== 'direkt' && this.darfFremdes())),
      );
      const davor = alt.nachrichten[alt.nachrichten.indexOf(weg!) - 1]?.id;
      // Sonst gälte wieder alles als ungelesen.
      const gelesen = Object.fromEntries(
        Object.entries(alt.gelesen).map(([p, bis]) => [p, bis === nachrichtId ? davor : bis]),
      );
      this.ersetze({ ...alt, nachrichten: alt.nachrichten.filter((n) => n !== weg), gelesen });
    });
  }

  private darfFremdes(): boolean {
    return !!this.sitzung()?.rechte.includes('fremdes_loeschen');
  }

  /** Wer sie angelegt hat und Admins, beide nur dabei. Ist davon niemand aktiv darin, alle. */
  private darfAendern(u: MockUnterhaltung): boolean {
    if (u.art !== 'gruppe') return false;
    const zustaendig = this.store
      .personen()
      .some(
        (p) => p.aktiv && u.personenIds.includes(p.id) && (p.admin || p.id === u.angelegtVonId),
      );
    return !zustaendig || u.angelegtVonId === this.ich() || this.darfFremdes();
  }

  private pruefe(erlaubt: boolean): void {
    if (!erlaubt) throw new Error('Das ist nicht erlaubt.');
  }

  private ich(): string {
    return this.sitzung()?.id ?? '';
  }

  private aktiv(id: string): boolean {
    return this.store.personen().some((p) => p.id === id && p.aktiv);
  }

  private meine(): MockUnterhaltung[] {
    return this.store.unterhaltungen().filter((u) => u.personenIds.includes(this.ich()));
  }

  private finde(id: string): MockUnterhaltung {
    const unterhaltung = this.meine().find((u) => u.id === id);
    if (!unterhaltung) throw new Error(`Unterhaltung ${id} gibt es nicht.`);
    return unterhaltung;
  }

  private nachVorne(neu: MockUnterhaltung): void {
    this.store.unterhaltungen.update((alle) => [neu, ...alle.filter((u) => u.id !== neu.id)]);
  }

  private ersetze(neu: MockUnterhaltung): void {
    this.store.unterhaltungen.update((alle) => alle.map((u) => (u.id === neu.id ? neu : u)));
  }

  private verlauf(u: MockUnterhaltung): MockNachricht[] {
    const davor = u.verborgen[this.ich()] ?? [];
    return u.nachrichten.filter((n) => !istAbgelaufen(n.datum) && !davor.includes(n.id));
  }

  private zeige(u: MockUnterhaltung): Unterhaltung {
    const { id, art, name, angelegtVonId } = u;
    const verlauf = this.verlauf(u);
    const letzte = verlauf.at(-1);
    const neue = verlauf.slice(verlauf.findIndex((n) => n.id === u.gelesen[this.ich()]) + 1);
    return {
      id,
      art,
      name,
      angelegtVonId,
      darfAendern: this.darfAendern(u),
      personen: u.personenIds
        .filter((p) => art === 'direkt' || this.aktiv(p))
        .map((p) => ({ id: p, name: this.store.personName(p) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'de')),
      ungelesen: neue.filter((n) => n.vonId !== this.ich()).length,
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
    return { ...n, von: this.store.personName(n.vonId), verweise };
  }
}

const passtAlsName = (name: string): boolean =>
  !!name.trim() && name.trim().length <= MAX_GRUPPENNAME;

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

  members(von: string, bis: string): Observable<MitgliedsZeile[]> {
    return antwort(() =>
      this.sortiert()
        .filter(({ member }) => liegtZwischen(member.seit, von, bis))
        .map(({ member: m, detail: d }) => ({
          year: m.year,
          num: m.num,
          vorname: m.vorname,
          nachname: m.nachname,
          geburt: m.geburt,
          svn: m.svn,
          adresse: d.adresse,
          mobil: d.mobil,
          email: d.email,
          seit: m.seit,
          status: m.status,
        })),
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
