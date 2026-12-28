import { ComponentType } from '@angular/cdk/portal';
import { Component, Injector, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Dialog } from '@angular/cdk/dialog';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { Router, RouterLink } from '@angular/router';
import {
  LucideBan,
  LucideCalendarPlus,
  LucideEllipsis,
  LucidePaperclip,
  LucidePencil,
  LucidePlus,
  LucidePrinter,
  LucideTrash2,
  LucideUpload,
  LucideUserCheck,
  LucideUsers,
  LucideUserX,
} from '@lucide/angular';
import {
  BehaviorSubject,
  EMPTY,
  Observable,
  catchError,
  defaultIfEmpty,
  filter,
  finalize,
  forkJoin,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { antragAusAkte } from '../../core/antrag';
import { DOKUMENT_DATEIEN, istWord, pruefeDokument } from '../../core/dateien';
import {
  STEHT_FEST_BIS,
  beitragsjahre,
  markeFuer,
  offeneJahre,
  offenerBetrag,
  ohneZahlungText,
  zahlbareJahre,
} from '../../core/beitraege';
import { jahrVon, sortierwert, volleJahre } from '../../core/datum';
import { IST_DEMO } from '../../core/demo';
import { heute } from '../../core/heute';
import {
  Anwesenheit,
  Detail,
  Leistung,
  Member,
  MemberAkte,
  MemberStatus,
  NeueBeratung,
  NeuerTermin,
  Note,
  Payment,
  Personenangaben,
  Sperreintrag,
  StammdatenAenderung,
  Termin,
  TerminStatus,
  memberKey,
  memberName,
  memberNr,
  topicColor,
} from '../../core/models';
import { AuthService, LeistungService, MemberService, TerminService } from '../../core/services';
import { ZU_OFT, endeVon, nichtErschienen } from '../../core/termine';
import { formatBetrag } from '../../core/zahlen';
import { BetragPipe, SatzPipe, TPipe, ZahlPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Avatar } from '../../shared/avatar';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { DruckService } from '../../shared/druck.service';
import { AufgabenStand } from '../../shared/aufgaben-stand';
import { fokusAuf } from '../../shared/fokus';
import { Ladefehler } from '../../shared/ladefehler';
import { Laedt } from '../../shared/laedt';
import { MeldungService } from '../../shared/meldung';
import { ANTRAG_DATEIEN, pruefeAntragDatei } from '../../shared/pruefungen';
import { StatusLabel } from '../../shared/status-label';
import { TermineGeaendert } from '../../shared/termine-geaendert';
import { leistungsName } from '../kalender/leistungsinfo';
import { TerminAktionen } from '../kalender/termin-aktionen';
import { landName } from '../../shared/laenderwahl';
import {
  BeratungDialog,
  DatenPruefenDialog,
  EintragDialog,
  StammdatenDialog,
  ZahlungDialog,
} from './dialoge';
import { AktenHinweise } from './akten-hinweise';
import { DatenHinweis } from './daten-hinweis';
import { Eintrag } from './eintrag';
import { kontaktTeile, stammdatenFelder } from './stammdaten';

/** So viele Beratungen sind zu sehen, bevor man auf „Alle anzeigen“ klickt. */
const ZUERST = 6;

/** Solange nichts geladen ist. */
const KEINE_TERMINE = { termine: [] as Termin[], leistungen: [] as Leistung[] };

/** Was nach dem Speichern unten steht, z. B. mit „Rückgängig“. */
interface Meldung {
  text: string;
  knopf?: { text: string; tun: () => void };
}

@Component({
  selector: 'app-mitglied',
  imports: [
    RouterLink,
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    Kopfleiste,
    Avatar,
    StatusLabel,
    TPipe,
    SatzPipe,
    ZahlPipe,
    BetragPipe,
    LucideBan,
    LucideCalendarPlus,
    LucideEllipsis,
    LucidePaperclip,
    LucidePencil,
    LucidePlus,
    LucidePrinter,
    LucideTrash2,
    LucideUpload,
    LucideUserCheck,
    LucideUserX,
    Ladefehler,
    Laedt,
    AktenHinweise,
    DatenHinweis,
    Eintrag,
  ],
  templateUrl: './mitglied.html',
  styleUrl: './mitglied.css',
})
export class Mitglied {
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly dialog = inject(Dialog);
  private readonly members = inject(MemberService);
  private readonly sprache = inject(SpracheService);
  private readonly meldung = inject(MeldungService);
  private readonly druck = inject(DruckService);
  private readonly termineService = inject(TerminService);
  private readonly leistungenService = inject(LeistungService);
  private readonly terminAktionen = inject(TerminAktionen);
  private readonly sitzung = inject(AuthService).sitzung;
  /** Dort stehen Name und Link zur Akte. */
  private readonly aufgaben = inject(AufgabenStand);

  protected readonly darfLoeschen = computed(
    () => this.sitzung()?.rechte.includes('mitglied_loeschen') ?? false,
  );

  /** Bei allen anderen ändert sich der Name nur über „Daten prüfen“. */
  private readonly darfNamenAendern = computed(
    () => this.sitzung()?.rechte.includes('name_aendern') ?? false,
  );

  /** Kommt aus der Adresse, z. B. „2019-200716“. */
  readonly nr = input.required<string>();

  /** undefined, solange geladen wird, und null, wenn es das Mitglied nicht gibt. */
  protected readonly akte = signal<MemberAkte | null | undefined>(undefined);
  /** Das Laden ist gescheitert. Das heißt nicht, dass es das Mitglied nicht gibt. */
  protected readonly ausfall = signal(false);
  private readonly ladeversuch = new BehaviorSubject<void>(undefined);

  /** Beim Wechsel zu einem anderen Mitglied beginnt die Seite wieder von vorne. */
  protected readonly tab = linkedSignal({ source: this.nr, computation: () => 'Beratungen' });
  protected readonly dateiFehler = linkedSignal({ source: this.nr, computation: () => '' });
  protected readonly laedtHoch = signal(false);
  protected readonly antragDateien = ANTRAG_DATEIEN;
  protected readonly dokumentDateien = DOKUMENT_DATEIEN;
  protected readonly istWord = istWord;
  protected readonly alleZeigen = linkedSignal({ source: this.nr, computation: () => false });

  /** Meldet jede Änderung an einem Termin, damit die Liste neu geladen wird. */
  private readonly terminStand = new BehaviorSubject<void>(undefined);
  /** Die Termine und alle Leistungen, für die Namen. null, wenn das Laden gescheitert ist. */
  private readonly geladeneTermine = toSignal(
    toObservable(this.nr).pipe(
      switchMap((nr) =>
        this.terminStand.pipe(
          switchMap(() =>
            forkJoin({
              termine: this.termineService.vonMitglied(nr),
              leistungen: this.leistungenService.list(),
            }).pipe(
              // Bei einem Ausfall endet das Laden ohne Wert.
              catchError(() => of(null)),
              defaultIfEmpty(null),
            ),
          ),
          // Beim Wechsel nie kurz die Termine des vorigen Mitglieds zeigen.
          startWith(KEINE_TERMINE),
        ),
      ),
    ),
    { initialValue: KEINE_TERMINE },
  );
  protected readonly termine = computed(() => this.geladeneTermine()?.termine ?? []);
  protected readonly termineFehlen = computed(() => this.geladeneTermine() === null);
  private readonly leistungen = computed(() => this.geladeneTermine()?.leistungen ?? []);
  protected readonly terminEnde = endeVon;
  /** So oft nicht erschienen, dass es oben in der Akte steht, sonst 0. */
  protected readonly gefehlt = computed(() => {
    const n = nichtErschienen(this.termine());
    return n >= ZU_OFT ? n : 0;
  });
  protected readonly terminZahlen = computed(() => {
    const alle = this.termine();
    return {
      gesamt: alle.length,
      da: alle.filter((t) => t.anwesenheit === 'Erschienen').length,
      nicht: alle.filter((t) => t.anwesenheit === 'Nicht erschienen').length,
      abgesagt: alle.filter((t) => t.status === 'Abgesagt').length,
    };
  });
  /** Die Einträge der Sperrliste, die noch gelten. */
  protected readonly sperren = computed(
    () => this.akte()?.detail.sperrliste.filter((s) => !s.aufgehobenAm) ?? [],
  );

  protected readonly icon = LucideUsers;
  protected readonly name = memberName;
  protected readonly nummer = memberNr;
  protected readonly themenfarbe = topicColor;
  protected readonly marke = markeFuer;

  constructor() {
    toObservable(this.nr)
      .pipe(
        // Nie die Akte des vorigen Mitglieds stehen lassen, auch wenn das Laden scheitert.
        switchMap((nr) =>
          this.ladeversuch.pipe(
            switchMap(() =>
              this.members.get(nr).pipe(
                // Bei einem Ausfall endet das Laden ohne Wert.
                catchError(() => EMPTY),
                defaultIfEmpty('ausfall' as const),
                startWith(undefined),
              ),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((antwort) => {
        this.ausfall.set(antwort === 'ausfall');
        this.akte.set(antwort === 'ausfall' ? undefined : antwort);
      });
    inject(TermineGeaendert)
      .aenderungen.pipe(takeUntilDestroyed())
      .subscribe(() => this.ladeTermine());
  }

  protected nochmalLaden(): void {
    this.ladeversuch.next();
  }

  // ---------- Anzeige ----------

  protected readonly tabs = computed(() => {
    const d = this.akte()?.detail;
    if (!d) return [];
    return [
      { name: 'Beratungen', anzahl: d.beratungen.length },
      { name: 'Termine', anzahl: this.termineFehlen() ? null : this.termine().length },
      { name: 'Zahlungen', anzahl: d.payments.length },
      { name: 'Notizen', anzahl: d.notes.length },
      { name: 'Dokumente', anzahl: d.docs.length },
      { name: 'Sperrliste', anzahl: this.sperren().length },
    ];
  });

  protected readonly titel = computed(() => {
    const akte = this.akte();
    return akte ? memberName(akte.member) : 'Mitglied';
  });

  protected readonly beratungen = computed(() => {
    const alle = this.akte()?.detail.beratungen ?? [];
    return this.alleZeigen() ? alle : alle.slice(0, ZUERST);
  });

  /**
   * Alle Jahre seit dem Eintritt, auch die offenen, das neueste zuerst. Jede Zahlung hat ihre Zeile,
   * ein Jahr ohne Zahlung eine leere.
   */
  protected readonly zahlungsZeilen = computed(() => {
    const akte = this.akte();
    if (!akte) return [];
    const { member, detail } = akte;
    const { beratungen } = detail;
    return beitragsjahre(member)
      .reverse()
      .flatMap((jahr) => {
        const marke = markeFuer(member, jahr);
        const offen = marke === 'teilweise' ? offenerBetrag(detail.payments, jahr) : null;
        const zahlungen = detail.payments.filter((p) => p.jahr === jahr);
        return (zahlungen.length ? zahlungen : [undefined]).map((zahlung) => ({
          jahr,
          zahlung,
          marke,
          // Bezahlt ohne eigene Zahlung gibt es nur durch den Dezember davor.
          text:
            marke === 'bezahlt' && !zahlung
              ? ohneZahlungText({ ...member, beratungen }, jahr)
              : this.markenText(member, jahr),
          offen,
        }));
      });
  });

  /** Das neueste oben, wie bei allem anderen in der Akte. */
  protected readonly dokumente = computed(() =>
    [...(this.akte()?.detail.docs ?? [])].sort((a, b) =>
      sortierwert(b.datum).localeCompare(sortierwert(a.datum)),
    ),
  );

  /** „Vorbei“ wird nur angezeigt, gespeichert bleibt „Geplant“. */
  protected terminStatus(t: Termin): TerminStatus | Anwesenheit | 'Vorbei' {
    if (t.anwesenheit) return t.anwesenheit;
    const vorbei = sortierwert(t.datum) < sortierwert(heute());
    return vorbei && t.status === 'Geplant' ? 'Vorbei' : t.status;
  }

  protected leistung(t: Termin): string {
    return leistungsName(t, this.leistungen());
  }

  protected readonly jahre = beitragsjahre;

  protected alter(m: Member): Text {
    const n = volleJahre(m.geburt, heute());
    return { satz: n === 1 ? 'alterEins' : 'alter', werte: { n } };
  }

  protected markenText(m: Member, jahr: number): string {
    const marke = markeFuer(m, jahr);
    return marke === 'teilweise' ? 'teilweise bezahlt' : marke;
  }

  /** „6 von 8 Jahren bezahlt · 2020 offen · 2026 teilweise bezahlt, noch 29,00 € offen“ */
  protected beitragsSaetze({ member, detail }: MemberAkte): Text[] {
    const gesamt = beitragsjahre(member).length;
    const offen = offeneJahre(member);
    const teilweise = beitragsjahre(member).filter((j) => markeFuer(member, j) === 'teilweise');
    // Die neueste Zahlung steht oben, mit ihr war das Jahr vollständig.
    const heuer =
      markeFuer(member, jahrVon(heute())) === 'bezahlt'
        ? detail.payments.find((p) => p.jahr === jahrVon(heute()))
        : undefined;
    const saetze: Text[] = [
      {
        satz: gesamt === 1 ? 'jahreBezahltEins' : 'jahreBezahlt',
        werte: { n: gesamt - offen.length - teilweise.length, gesamt },
      },
    ];
    if (offen.length) saetze.push({ satz: 'jahreOffen', werte: { jahre: offen.join(', ') } });
    for (const jahr of teilweise) {
      const betrag = formatBetrag(offenerBetrag(detail.payments, jahr) ?? 0);
      saetze.push({ satz: 'jahrTeilweise', werte: { jahr, betrag } });
    }
    if (heuer) {
      saetze.push({ satz: 'jahrBezahltAm', werte: { jahr: heuer.jahr, datum: heuer.datum } });
    }
    return saetze;
  }

  protected stammdaten(d: Detail) {
    const felder = stammdatenFelder(d).map((f) => {
      let wert: string = d[f.name];
      if (f.name === 'geschlecht') wert = this.sprache.t(wert);
      if (f.name === 'staatsangehoerigkeit' || f.name === 'herkunft') {
        // „Staatenlos“ steht im Wörterbuch, die Länder nennt der Browser.
        wert = this.sprache.t(landName(wert, this.sprache.sprache()));
      }
      return { label: f.label, teile: kontaktTeile(f.name, wert || '–') };
    });
    // Aus der Anmeldung, ändern lässt es sich nicht.
    const erfahren = { text: this.sprache.t(d.survey || '–'), link: null };
    return [...felder, { label: 'Von uns erfahren durch', teile: [erfahren] }];
  }

  /** Pfeiltasten wechseln zwischen den Tabs, wie man es von Tabs gewohnt ist. */
  protected tabTaste(e: KeyboardEvent): void {
    const namen = this.tabs().map((t) => t.name);
    const jetzt = namen.indexOf(this.tab());
    const ziel = {
      ArrowRight: (jetzt + 1) % namen.length,
      ArrowLeft: (jetzt - 1 + namen.length) % namen.length,
      Home: 0,
      End: namen.length - 1,
    }[e.key];
    if (ziel === undefined) return;
    e.preventDefault();
    this.tab.set(namen[ziel]);
    document.getElementById(`tab-${namen[ziel]}`)?.focus();
  }

  // ---------- Aktionen ----------

  protected beratungErfassen(): void {
    const nr = this.nr();
    this.oeffne(BeratungDialog, 'Beratung erfassen', {
      speichern: (beratung: NeueBeratung) =>
        this.speichere(this.members.addBeratung(nr, beratung), 'Beratung gespeichert'),
    });
  }

  /** Termine aus der Akte sind immer für dieses Mitglied. */
  protected readonly terminVorgabe = computed((): Partial<NeuerTermin> => {
    const akte = this.akte();
    return akte ? { mitgliedNr: memberKey(akte.member), name: memberName(akte.member) } : {};
  });

  protected terminAnlegen(): void {
    this.terminAktionen
      .anlegen(this.terminVorgabe())
      .pipe(finalize(() => this.ladeTermine()))
      .subscribe(() => this.tab.set('Termine'));
  }

  protected ladeTermine(): void {
    this.terminStand.next();
  }

  protected zeigeTermine(): void {
    this.ladeTermine();
    this.tab.set('Termine');
  }

  protected terminBearbeiten(termin: Termin): void {
    // Auch nach „Abbrechen“ neu laden: Wurde etwas abgelehnt, steht danach der neue Stand da.
    this.terminAktionen
      .bearbeiten(termin)
      .pipe(finalize(() => this.ladeTermine()))
      .subscribe();
  }

  protected zahlungErfassen({ member, detail }: MemberAkte): void {
    const nr = this.nr();
    const { beratungen } = detail;
    if (!zahlbareJahre({ ...member, beratungen, zahlungen: detail.payments }).length) {
      this.meldung.zeige(
        this.sprache.satz('allesBezahltBis', {
          jahr: STEHT_FEST_BIS,
          naechstes: STEHT_FEST_BIS + 1,
        }),
        'hinweis',
      );
      return;
    }
    this.oeffne(ZahlungDialog, 'Zahlung erfassen', {
      member: { ...member, beratungen },
      zahlungen: detail.payments,
      speichern: (zahlung: Payment) =>
        this.speichere(this.members.addPayment(nr, zahlung), (akte) =>
          this.zahlungsMeldung(nr, zahlung, akte),
        ),
    });
  }

  /** „30,00 € für 2026 gespeichert, noch 29,00 € offen“, denn danach fragt die Person am Tisch. */
  private zahlungsMeldung(
    nr: string,
    { jahr, betrag }: Payment,
    { member, detail }: MemberAkte,
  ): Meldung {
    const teilweise = markeFuer(member, jahr) === 'teilweise';
    const text = this.sprache.satz(teilweise ? 'zahlungNochOffen' : 'zahlungAllesDa', {
      betrag: formatBetrag(betrag),
      jahr,
      offen: formatBetrag(offenerBetrag(detail.payments, jahr) ?? 0),
    });
    if (member.status === 'Aktiv' || jahr < jahrVon(heute())) return { text };
    return {
      text: `${text}. ${this.sprache.t('Mitglied ist passiv.')}`,
      knopf: { text: 'Aktiv setzen', tun: () => this.setzeStatus(nr, 'Aktiv') },
    };
  }

  protected datenPruefen({ member }: MemberAkte): void {
    const nr = this.nr();
    this.oeffne(DatenPruefenDialog, 'Daten prüfen', {
      member,
      speichern: (angaben: Personenangaben) =>
        this.speichere(this.members.datenGeprueft(nr, angaben), 'Daten geprüft').pipe(
          // In den Aufgaben steht der Name des Mitglieds.
          tap(() => this.aufgaben.neuLaden()),
        ),
    });
  }

  protected stammdatenBearbeiten({ member, detail }: MemberAkte): void {
    const nr = this.nr();
    const { vorname, nachname, geburt } = member;
    // Solange die Daten zu prüfen sind, geht es nur über „Prüfen“.
    const person =
      this.darfNamenAendern() && !detail.datenPruefen ? { vorname, nachname, geburt } : null;
    this.oeffne(StammdatenDialog, 'Stammdaten bearbeiten', {
      detail,
      person,
      // `detail` ist der Stand, der im Dialog zu sehen ist, auch wenn die Akte neu geladen wird.
      speichern: (neu: StammdatenAenderung) =>
        this.speichere(
          this.members.updateStammdaten(nr, { ...detail, ...person }, neu),
          'Stammdaten gespeichert',
        ).pipe(tap(() => this.aufgaben.neuLaden())),
    });
  }

  protected notizAnlegen(): void {
    const nr = this.nr();
    const titel = 'Notiz anlegen';
    this.oeffne(EintragDialog, titel, {
      titel,
      label: 'Notiz',
      speichern: (text: string) =>
        this.speichere(this.members.notizAnlegen(nr, text), 'Notiz gespeichert'),
    });
  }

  protected notizBearbeiten(notiz: Note): void {
    const nr = this.nr();
    const titel = 'Notiz bearbeiten';
    this.oeffne(EintragDialog, titel, {
      titel,
      label: 'Notiz',
      text: notiz.text,
      speichern: (text: string) =>
        this.speichere(this.members.notizAendern(nr, notiz, text), 'Notiz gespeichert'),
    });
  }

  protected notizLoeschen({ id }: Note): void {
    const nr = this.nr();
    const frage: Rueckfrage = {
      titel: 'Notiz löschen?',
      text: 'Das lässt sich nicht rückgängig machen.',
      knopf: 'Löschen',
    };
    this.frage<boolean>(RueckfrageDialog, frage.titel, frage)
      .pipe(switchMap(() => this.speichere(this.members.notizLoeschen(nr, id), 'Notiz gelöscht')))
      .subscribe(() => this.fokusAufTab('Notizen'));
  }

  /** Von der neuesten Notiz oben zu allen im Reiter. */
  protected zeigeNotizen(): void {
    this.tab.set('Notizen');
    document.getElementById('tab-Notizen')?.focus();
  }

  protected sperreSetzen(): void {
    const nr = this.nr();
    const titel = 'Auf die Sperrliste setzen';
    this.oeffne(EintragDialog, titel, {
      titel,
      label: 'Grund',
      speichern: (grund: string) =>
        this.speichere(this.members.sperren(nr, grund), 'Auf die Sperrliste gesetzt'),
    });
  }

  protected sperreAufheben({ id }: Sperreintrag): void {
    const nr = this.nr();
    const frage: Rueckfrage = {
      titel: 'Sperre aufheben?',
      text: 'Der Eintrag bleibt als aufgehoben stehen.',
      knopf: 'Aufheben',
      gefahr: false,
    };
    this.frage<boolean>(RueckfrageDialog, frage.titel, frage)
      .pipe(
        switchMap(() => this.speichere(this.members.sperreAufheben(nr, id), 'Sperre aufgehoben')),
      )
      .subscribe(() => this.fokusAufTab(this.tab()));
  }

  /** Der Knopf, mit dem man etwas gelöscht oder aufgehoben hat, ist danach weg. */
  private fokusAufTab(name: string): void {
    fokusAuf(this.injector, () => document.getElementById(`tab-${name}`));
  }

  protected statusWechseln({ member }: MemberAkte): void {
    this.setzeStatus(this.nr(), member.status === 'Aktiv' ? 'Passiv' : 'Aktiv', member.status);
  }

  /** Mit `bisher` lässt es sich rückgängig machen, auch wenn dann eine andere Akte offen ist. */
  private setzeStatus(nr: string, neu: MemberStatus, bisher?: MemberStatus): void {
    const text = neu === 'Aktiv' ? 'Mitglied ist jetzt aktiv' : 'Mitglied ist jetzt passiv';
    const knopf = bisher && { text: 'Rückgängig', tun: () => this.setzeStatus(nr, bisher) };
    this.speichere(this.members.setStatus(nr, neu), () => ({ text, knopf })).subscribe();
  }

  protected adresse(id: string | undefined): string | null {
    return id ? this.members.dokumentAdresse(this.nr(), id) : null;
  }

  protected antragHochladen(eingabe: HTMLInputElement): void {
    this.hochladen(
      eingabe,
      pruefeAntragDatei,
      (datei) => this.members.antragAblegen(this.nr(), true, datei),
      'Antrag gespeichert',
    );
  }

  protected dokumentHochladen(eingabe: HTMLInputElement): void {
    this.hochladen(
      eingabe,
      pruefeDokument,
      (datei) => this.members.dokumentAblegen(this.nr(), datei),
      'Dokument gespeichert',
    );
  }

  private hochladen(
    eingabe: HTMLInputElement,
    pruefe: (datei: File) => string,
    ablegen: (datei: File) => Observable<MemberAkte>,
    meldung: string,
  ): void {
    const datei = eingabe.files?.[0];
    eingabe.value = ''; // sonst löst dieselbe Datei beim zweiten Mal nichts aus
    if (!datei || this.laedtHoch()) return;
    const fehler = pruefe(datei);
    this.dateiFehler.set(fehler);
    if (fehler) return;
    this.laedtHoch.set(true);
    this.speichere(ablegen(datei), meldung)
      .pipe(finalize(() => this.laedtHoch.set(false)))
      .subscribe();
  }

  protected antragDrucken(akte: MemberAkte): void {
    this.druck.druckeEinmal(antragAusAkte(akte));
  }

  protected loeschen({ member }: MemberAkte): void {
    // Am Server überdauern die Zahlungen das Löschen, in der Demo nicht.
    const satz = IST_DEMO ? 'loeschenFrage' : 'loeschenFrageBackend';
    const frage: Rueckfrage = {
      titel: 'Mitglied löschen?',
      text: { satz, werte: { name: memberName(member) } },
      knopf: 'Löschen',
    };
    this.frage<boolean>(RueckfrageDialog, frage.titel, frage)
      .pipe(switchMap(() => this.members.remove(this.nr())))
      .subscribe(() => {
        this.aufgaben.neuLaden();
        this.meldung.zeige('Mitglied gelöscht');
        this.router.navigateByUrl('/mitglieder');
      });
  }

  private oeffne<T>(dialog: ComponentType<unknown>, titel: string, data?: unknown) {
    const optionen = { ...DIALOG, data, ariaLabel: this.sprache.t(titel) };
    return this.dialog.open<T>(dialog, optionen);
  }

  /** Öffnet einen Dialog und liefert nur dann etwas, wenn er bestätigt wurde. */
  private frage<T>(dialog: ComponentType<unknown>, titel: string, data?: unknown): Observable<T> {
    return this.oeffne<T>(dialog, titel, data).closed.pipe(
      filter((antwort): antwort is NonNullable<typeof antwort> => !!antwort),
    );
  }

  /** Zeigt nach dem Speichern die neue Akte. Scheitert es, wird die Akte neu geladen. */
  private speichere(
    anfrage: Observable<MemberAkte>,
    meldung: string | ((akte: MemberAkte) => Meldung),
  ): Observable<MemberAkte> {
    let gelungen = false;
    return anfrage.pipe(
      tap((akte) => {
        gelungen = true;
        // Inzwischen kann ein anderes Mitglied offen sein.
        if (memberKey(akte.member) === this.nr()) this.akte.set(akte);
        const { text, knopf } = typeof meldung === 'string' ? { text: meldung } : meldung(akte);
        this.meldung.zeige(text, 'erfolg', knopf);
      }),
      finalize(() => {
        if (!gelungen) this.ladeNeu();
      }),
    );
  }

  /** Im Hintergrund, die Seite zeigt so lange den alten Stand. */
  private ladeNeu(): void {
    const nr = this.nr();
    this.members.get(nr).subscribe((akte) => {
      if (nr === this.nr()) this.akte.set(akte);
    });
  }
}
