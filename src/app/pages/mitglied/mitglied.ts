import { ComponentType } from '@angular/cdk/portal';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Dialog } from '@angular/cdk/dialog';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { Router, RouterLink } from '@angular/router';
import {
  LucideCalendarPlus,
  LucideCheck,
  LucideEllipsis,
  LucidePaperclip,
  LucidePencil,
  LucidePlus,
  LucidePrinter,
  LucideRotateCcw,
  LucideTrash2,
  LucideUpload,
  LucideUserCheck,
  LucideUsers,
  LucideUserX,
} from '@lucide/angular';
import {
  BehaviorSubject,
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
import {
  beitragsjahre,
  markeFuer,
  offeneJahre,
  offenerBetrag,
  ohneZahlungText,
} from '../../core/beitraege';
import { jahrVon, sortierwert, volleJahre } from '../../core/datum';
import { IST_DEMO } from '../../core/demo';
import { heute } from '../../core/heute';
import {
  Beratung,
  Detail,
  Doc,
  Leistung,
  Member,
  MemberAkte,
  NeueBeratung,
  NeuerTermin,
  Note,
  Payment,
  Stammdaten,
  Termin,
  TerminStatus,
  memberKey,
  memberName,
  memberNr,
  topicColor,
} from '../../core/models';
import {
  AuthService,
  Eintragsliste,
  LeistungService,
  MemberService,
  TerminService,
} from '../../core/services';
import { endeVon } from '../../core/termine';
import { formatBetrag } from '../../core/zahlen';
import { BetragPipe, SatzPipe, TPipe, ZahlPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Avatar } from '../../shared/avatar';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { DruckService } from '../../shared/druck.service';
import { AufgabenStand } from '../../shared/aufgaben-stand';
import { Ladefehler } from '../../shared/ladefehler';
import { MeldungService } from '../../shared/meldung';
import { ANTRAG_DATEIEN, pruefeAntragDatei } from '../../shared/pruefungen';
import { StatusLabel } from '../../shared/status-label';
import { leistungsName } from '../kalender/leistungsinfo';
import { TerminAktionen } from '../kalender/termin-aktionen';
import { landName } from '../../shared/laenderwahl';
import { BeratungDialog, EintragDialog, StammdatenDialog, ZahlungDialog } from './dialoge';
import { Eintraege } from './eintraege';
import { NameDialog, NameDialogDaten } from '../../shared/name-dialog';
import { teileName } from '../../core/dateien';
import { stammdatenFelder } from './stammdaten';

/** So viele Beratungen sind zu sehen, bevor man auf „Alle anzeigen“ klickt. */
const ZUERST = 6;

/** Was in den beiden Tabs jeweils anders heißt. */
const EINTRAGSLISTEN = {
  notizen: {
    anlegen: 'Notiz anlegen',
    bearbeiten: 'Notiz bearbeiten',
    gespeichert: 'Notiz gespeichert',
    loeschen: 'Notiz löschen?',
    frage: 'notizLoeschenFrage',
    geloescht: 'Notiz gelöscht',
    label: 'Notiz',
  },
  sperrliste: {
    anlegen: 'Eintrag anlegen',
    bearbeiten: 'Eintrag bearbeiten',
    gespeichert: 'Eintrag gespeichert',
    loeschen: 'Eintrag löschen?',
    frage: 'eintragLoeschenFrage',
    geloescht: 'Eintrag gelöscht',
    label: 'Eintrag',
  },
} as const;

/** Solange nichts geladen ist. */
const KEINE_TERMINE = { termine: [] as Termin[], leistungen: [] as Leistung[] };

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
    LucideCalendarPlus,
    LucideCheck,
    LucideEllipsis,
    LucidePaperclip,
    LucidePencil,
    LucidePlus,
    LucidePrinter,
    LucideRotateCcw,
    LucideTrash2,
    LucideUpload,
    LucideUserCheck,
    LucideUserX,
    Ladefehler,
    Eintraege,
  ],
  templateUrl: './mitglied.html',
  styleUrl: './mitglied.css',
})
export class Mitglied {
  private readonly router = inject(Router);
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

  /** Umbenennen und löschen darf, wer die Datei hochgeladen hat oder Fremdes löschen darf. */
  protected darfDokument({ hochgeladenVonId }: Doc): boolean {
    const sitzung = this.sitzung();
    return sitzung?.id === hochgeladenVonId || !!sitzung?.rechte.includes('fremdes_loeschen');
  }

  protected readonly darfLoeschen = computed(
    () => this.sitzung()?.rechte.includes('mitglied_loeschen') ?? false,
  );

  /** Kommt aus der Adresse, z. B. „2019-200716“. */
  readonly nr = input.required<string>();

  /** undefined, solange geladen wird, und null, wenn es das Mitglied nicht gibt. */
  protected readonly akte = signal<MemberAkte | null | undefined>(undefined);

  /** Beim Wechsel zu einem anderen Mitglied beginnt die Seite wieder von vorne. */
  protected readonly tab = linkedSignal({ source: this.nr, computation: () => 'Beratungen' });
  protected readonly dateiFehler = linkedSignal({ source: this.nr, computation: () => '' });
  protected readonly laedtHoch = signal(false);
  protected readonly antragDateien = ANTRAG_DATEIEN;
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

  protected readonly icon = LucideUsers;
  protected readonly name = memberName;
  protected readonly nummer = memberNr;
  protected readonly themenfarbe = topicColor;
  protected readonly marke = markeFuer;

  constructor() {
    toObservable(this.nr)
      .pipe(
        // Nie die Akte des vorigen Mitglieds stehen lassen, auch wenn das Laden scheitert.
        switchMap((nr) => this.members.get(nr).pipe(startWith(undefined))),
        takeUntilDestroyed(),
      )
      .subscribe((akte) => this.akte.set(akte));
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
      { name: 'Sperrliste', anzahl: d.sperrliste.length },
      { name: 'Umfrage', anzahl: d.survey ? 1 : 0 },
    ];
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
              ? ohneZahlungText(member, jahr)
              : this.markenText(member, jahr),
          offen,
        }));
      });
  });

  /** „Vorbei“ wird nur angezeigt, gespeichert bleibt „Geplant“. */
  protected terminStatus(t: Termin): TerminStatus | 'Vorbei' {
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

  protected kennzahlen({
    member,
    detail,
  }: MemberAkte): { titel: string; wert: Text; info: Text }[] {
    const jahr = jahrVon(heute());
    const dauer = volleJahre(member.seit, heute());
    const zuletzt = (eintraege: { datum: string }[]): Text =>
      eintraege.length
        ? { satz: 'zuletzt', werte: { datum: eintraege[0].datum } }
        : 'keine Einträge';
    return [
      {
        titel: 'Beratungen',
        wert: String(detail.beratungen.length),
        info: {
          satz: 'anzahlInJahr',
          werte: { n: detail.beratungen.filter((b) => jahrVon(b.datum) === jahr).length, jahr },
        },
      },
      {
        titel: 'Mitglied',
        wert: { satz: dauer === 1 ? 'mitgliedsdauerEins' : 'mitgliedsdauer', werte: { n: dauer } },
        info: { satz: 'seitJahr', werte: { jahr: jahrVon(member.seit) } },
      },
      {
        titel: 'Zahlungen',
        wert: String(detail.payments.length),
        info: zuletzt(detail.payments),
      },
      { titel: 'Notizen', wert: String(detail.notes.length), info: zuletzt(detail.notes) },
      {
        titel: 'Sperrliste',
        wert: String(detail.sperrliste.length),
        info: zuletzt(detail.sperrliste),
      },
    ];
  }

  protected stammdaten(d: Detail): { label: string; wert: string }[] {
    return stammdatenFelder(d).map((f) => {
      let wert: string = d[f.name];
      if (f.name === 'geschlecht') wert = this.sprache.t(wert);
      if (f.name === 'staatsangehoerigkeit' || f.name === 'herkunft') {
        // „Staatenlos“ steht im Wörterbuch, die Länder nennt der Browser.
        wert = this.sprache.t(landName(wert, this.sprache.sprache()));
      }
      return { label: f.label, wert: wert || '–' };
    });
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
    this.oeffne(ZahlungDialog, 'Zahlung erfassen', {
      member,
      zahlungen: detail.payments,
      speichern: (zahlung: Payment) =>
        this.speichere(this.members.addPayment(nr, zahlung), 'Zahlung gespeichert'),
    });
  }

  protected stammdatenBearbeiten({ detail }: MemberAkte): void {
    const nr = this.nr();
    this.oeffne(StammdatenDialog, 'Stammdaten bearbeiten', {
      detail,
      // `detail` ist der Stand, der im Dialog zu sehen ist, auch wenn die Akte neu geladen wird.
      speichern: (neu: Stammdaten) =>
        this.speichere(
          this.members.updateStammdaten(nr, detail, neu),
          'Stammdaten gespeichert',
        ).pipe(tap(() => this.aufgaben.neuLaden())),
    });
  }

  protected statusWechseln({ member }: MemberAkte): void {
    const neu = member.status === 'Aktiv' ? 'Passiv' : 'Aktiv';
    this.speichere(
      this.members.setStatus(this.nr(), neu),
      neu === 'Aktiv' ? 'Mitglied ist jetzt aktiv' : 'Mitglied ist jetzt passiv',
    ).subscribe();
  }

  protected adresse(id: string): string | null {
    return this.members.dokumentAdresse(this.nr(), id);
  }

  protected anhaenge(beratungId: string): Doc[] {
    return this.akte()?.detail.docs.filter((d) => d.beratungId === beratungId) ?? [];
  }

  /** Das Datum der Beratung, zu der die Datei gehört, oder null. */
  protected anhangVon(dokument: Doc): string | null {
    const beratungen = this.akte()?.detail.beratungen ?? [];
    return beratungen.find((b) => b.id === dokument.beratungId)?.datum ?? null;
  }

  protected beratungsStatusWechseln({ id, status }: Beratung): void {
    const neu = status === 'Abgeschlossen' ? 'In Bearbeitung' : 'Abgeschlossen';
    this.speichere(
      this.members.setBeratungStatus(this.nr(), id, neu),
      'Status gespeichert',
    ).subscribe();
  }

  /** Für welche Beratung die Datei gerade ausgewählt wird. */
  private anhangZiel?: { nr: string; beratungId: string };

  protected anhangWaehlen({ id }: Beratung, eingabe: HTMLInputElement): void {
    // Beim Klick festhalten: Die Datei darf nie beim falschen Mitglied landen.
    this.anhangZiel = { nr: this.nr(), beratungId: id };
    eingabe.click();
  }

  protected anhangHochladen(eingabe: HTMLInputElement): void {
    const datei = eingabe.files?.[0];
    eingabe.value = ''; // sonst löst dieselbe Datei beim zweiten Mal nichts aus
    const ziel = this.anhangZiel;
    if (!datei || !ziel || this.laedtHoch()) return;
    const fehler = pruefeAntragDatei(datei);
    if (fehler) {
      // In der Tabellenzeile ist dafür kein Platz.
      this.meldung.zeige(fehler, 'hinweis');
      return;
    }
    this.laedtHoch.set(true);
    this.speichere(this.members.addAnhang(ziel.nr, ziel.beratungId, datei), 'Anhang gespeichert')
      .pipe(finalize(() => this.laedtHoch.set(false)))
      .subscribe();
  }

  protected eintragAnlegen(liste: Eintragsliste): void {
    const nr = this.nr();
    const texte = EINTRAGSLISTEN[liste];
    this.oeffne(EintragDialog, texte.anlegen, {
      titel: texte.anlegen,
      label: texte.label,
      speichern: (text: string) =>
        this.speichere(this.members.addEintrag(nr, liste, text), texte.gespeichert),
    });
  }

  protected eintragBearbeiten(liste: Eintragsliste, { id, text }: Note): void {
    const nr = this.nr();
    const texte = EINTRAGSLISTEN[liste];
    this.oeffne(EintragDialog, texte.bearbeiten, {
      titel: texte.bearbeiten,
      label: texte.label,
      text,
      // `text` ist der Stand, der im Dialog zu sehen war, auch wenn die Akte neu geladen wird.
      speichern: (neu: string) =>
        this.speichere(this.members.updateEintrag(nr, liste, id, text, neu), texte.gespeichert),
    });
  }

  protected eintragLoeschen(liste: Eintragsliste, { id, datum }: Note): void {
    const nr = this.nr();
    const texte = EINTRAGSLISTEN[liste];
    this.loeschenNachFrage(
      { titel: texte.loeschen, text: { satz: texte.frage, werte: { datum } }, knopf: 'Löschen' },
      () => this.speichere(this.members.removeEintrag(nr, liste, id), texte.geloescht),
    );
  }

  protected dokumentUmbenennen({ id, name }: Doc): void {
    const nr = this.nr();
    const [stamm, endung] = teileName(name);
    const daten: NameDialogDaten = {
      titel: 'Umbenennen',
      name: stamm,
      hoechstens: 200 - endung.length,
      // `name` ist der Stand, der im Dialog zu sehen war, auch wenn die Akte neu geladen wird.
      speichere: (neu) =>
        this.speichere(
          this.members.renameDokument(nr, id, name, neu + endung),
          'Dokument umbenannt',
        ),
    };
    this.oeffne(NameDialog, daten.titel, daten);
  }

  protected dokumentLoeschen({ id, name }: Doc): void {
    const nr = this.nr();
    this.loeschenNachFrage(
      {
        titel: 'Dokument löschen?',
        text: { satz: 'dokumentLoeschenFrage', werte: { name } },
        knopf: 'Löschen',
      },
      () => this.speichere(this.members.removeDokument(nr, id), 'Dokument gelöscht'),
    );
  }

  private loeschenNachFrage(frage: Rueckfrage, loesche: () => Observable<unknown>): void {
    this.frage<boolean>(RueckfrageDialog, frage.titel, frage).pipe(switchMap(loesche)).subscribe();
  }

  protected antragHochladen(eingabe: HTMLInputElement): void {
    const datei = eingabe.files?.[0];
    eingabe.value = ''; // sonst löst dieselbe Datei beim zweiten Mal nichts aus
    if (!datei || this.laedtHoch()) return;
    const fehler = pruefeAntragDatei(datei);
    this.dateiFehler.set(fehler);
    if (fehler) return;
    this.laedtHoch.set(true);
    this.speichere(this.members.antragAblegen(this.nr(), true, datei), 'Antrag gespeichert')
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
  private speichere(anfrage: Observable<MemberAkte>, meldung: string): Observable<MemberAkte> {
    let gelungen = false;
    return anfrage.pipe(
      tap((akte) => {
        gelungen = true;
        // Inzwischen kann ein anderes Mitglied offen sein.
        if (memberKey(akte.member) === this.nr()) this.akte.set(akte);
        this.meldung.zeige(meldung);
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
