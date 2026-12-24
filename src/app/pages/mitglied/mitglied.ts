import { ComponentType } from '@angular/cdk/portal';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Dialog } from '@angular/cdk/dialog';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { Router, RouterLink } from '@angular/router';
import {
  LucideCalendarPlus,
  LucideEllipsis,
  LucidePaperclip,
  LucidePencil,
  LucidePlus,
  LucidePrinter,
  LucideTrash2,
  LucideUserCheck,
  LucideUsers,
  LucideUserX,
} from '@lucide/angular';
import { BehaviorSubject, Observable, filter, startWith, switchMap } from 'rxjs';
import { antragAusAkte } from '../../core/antrag';
import { beitragsjahre, markeFuer, offeneJahre, zahlbareJahre } from '../../core/beitraege';
import { jahrVon, sortierwert, volleJahre } from '../../core/datum';
import { heute } from '../../core/heute';
import {
  Detail,
  Member,
  MemberAkte,
  NeueBeratung,
  NeuerTermin,
  Payment,
  Stammdaten,
  Termin,
  TerminStatus,
  memberKey,
  memberName,
  memberNr,
  topicColor,
} from '../../core/models';
import { LeistungService, MemberService, TerminService } from '../../core/services';
import { endeVon } from '../../core/termine';
import { BetragPipe, SatzPipe, TPipe, ZahlPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Avatar } from '../../shared/avatar';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { DruckService } from '../../shared/druck.service';
import { MeldungService } from '../../shared/meldung';
import { StatusLabel } from '../../shared/status-label';
import { leistungsName } from '../kalender/leistungsinfo';
import { TerminAktionen } from '../kalender/termin-aktionen';
import { BeratungDialog, StammdatenDialog, ZahlungDialog } from './dialoge';
import { stammdatenFelder } from './stammdaten';

/** So viele Beratungen sind zu sehen, bevor man auf „Alle anzeigen“ klickt. */
const ZUERST = 6;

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
    LucideEllipsis,
    LucidePaperclip,
    LucidePencil,
    LucidePlus,
    LucidePrinter,
    LucideTrash2,
    LucideUserCheck,
    LucideUserX,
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
  private readonly terminAktionen = inject(TerminAktionen);

  /** Kommt aus der Adresse, z. B. „2019-200716“. */
  readonly nr = input.required<string>();

  /** undefined, solange geladen wird, und null, wenn es das Mitglied nicht gibt. */
  protected readonly akte = signal<MemberAkte | null | undefined>(undefined);

  /** Beim Wechsel zu einem anderen Mitglied beginnt die Seite wieder von vorne. */
  protected readonly tab = linkedSignal({ source: this.nr, computation: () => 'Beratungen' });
  protected readonly alleZeigen = linkedSignal({ source: this.nr, computation: () => false });

  /** Meldet jede Änderung an einem Termin, damit die Liste neu geladen wird. */
  private readonly terminStand = new BehaviorSubject<void>(undefined);
  protected readonly termine = toSignal(
    toObservable(this.nr).pipe(
      switchMap((nr) =>
        this.terminStand.pipe(
          switchMap(() => this.termineService.vonMitglied(nr)),
          // Beim Wechsel nie kurz die Termine des vorigen Mitglieds zeigen.
          startWith([] as Termin[]),
        ),
      ),
    ),
    { initialValue: [] as Termin[] },
  );
  private readonly leistungen = toSignal(inject(LeistungService).list(), { initialValue: [] });
  protected readonly terminEnde = endeVon;

  protected readonly icon = LucideUsers;
  protected readonly name = memberName;
  protected readonly nummer = memberNr;
  protected readonly themenfarbe = topicColor;
  protected readonly marke = markeFuer;

  constructor() {
    toObservable(this.nr)
      .pipe(
        switchMap((nr) => this.members.get(nr)),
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
      { name: 'Termine', anzahl: this.termine().length },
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

  /** Alle Jahre seit dem Eintritt, auch die offenen, das neueste zuerst. */
  protected readonly zahlungsJahre = computed(() => {
    const akte = this.akte();
    if (!akte) return [];
    return beitragsjahre(akte.member)
      .reverse()
      .map((jahr) => ({ jahr, zahlung: akte.detail.payments.find((p) => p.jahr === jahr) }));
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

  /** „7 von 8 Jahren bezahlt · 2020 offen · 2026 bezahlt am 24.02.2026“ */
  protected beitragsSaetze({ member, detail }: MemberAkte): Text[] {
    const gesamt = beitragsjahre(member).length;
    const offen = offeneJahre(member);
    const heuer = detail.payments.find((p) => p.jahr === jahrVon(heute()));
    const saetze: Text[] = [
      {
        satz: gesamt === 1 ? 'jahreBezahltEins' : 'jahreBezahlt',
        werte: { n: gesamt - offen.length, gesamt },
      },
    ];
    if (offen.length) saetze.push({ satz: 'jahreOffen', werte: { jahre: offen.join(', ') } });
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
    return stammdatenFelder(d).map((f) => ({ label: f.label, wert: d[f.name] || '–' }));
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
    this.frage<NeueBeratung>(BeratungDialog, 'Beratung erfassen').subscribe((beratung) =>
      this.speichere(this.members.addBeratung(this.nr(), beratung), 'Beratung gespeichert'),
    );
  }

  /** Termine aus der Akte sind immer für dieses Mitglied. */
  protected readonly terminVorgabe = computed((): Partial<NeuerTermin> => {
    const akte = this.akte();
    return akte ? { mitglied: memberKey(akte.member), name: memberName(akte.member) } : {};
  });

  protected terminAnlegen(): void {
    this.terminAktionen.anlegen(this.terminVorgabe()).subscribe(() => this.zeigeTermine());
  }

  protected zeigeTermine(): void {
    this.terminStand.next();
    this.tab.set('Termine');
  }

  protected terminBearbeiten(termin: Termin): void {
    this.terminAktionen.bearbeiten(termin).subscribe(() => this.terminStand.next());
  }

  protected zahlungErfassen({ member }: MemberAkte): void {
    this.frage<Payment>(ZahlungDialog, 'Zahlung erfassen', zahlbareJahre(member)).subscribe(
      (zahlung) =>
        this.speichere(this.members.addPayment(this.nr(), zahlung), 'Zahlung gespeichert'),
    );
  }

  protected stammdatenBearbeiten({ detail }: MemberAkte): void {
    this.frage<Stammdaten>(StammdatenDialog, 'Stammdaten bearbeiten', detail).subscribe((daten) =>
      this.speichere(this.members.updateStammdaten(this.nr(), daten), 'Stammdaten gespeichert'),
    );
  }

  protected statusWechseln({ member }: MemberAkte): void {
    const neu = member.status === 'Aktiv' ? 'Passiv' : 'Aktiv';
    this.speichere(
      this.members.setStatus(this.nr(), neu),
      neu === 'Aktiv' ? 'Mitglied ist jetzt aktiv' : 'Mitglied ist jetzt passiv',
    );
  }

  protected antragDrucken(akte: MemberAkte): void {
    this.druck.druckeEinmal(antragAusAkte(akte));
  }

  protected loeschen({ member }: MemberAkte): void {
    const frage: Rueckfrage = {
      titel: 'Mitglied löschen?',
      text: { satz: 'loeschenFrage', werte: { name: memberName(member) } },
      knopf: 'Löschen',
    };
    this.frage<boolean>(RueckfrageDialog, frage.titel, frage)
      .pipe(switchMap(() => this.members.remove(this.nr())))
      .subscribe(() => {
        this.meldung.zeige('Mitglied gelöscht');
        this.router.navigateByUrl('/mitglieder');
      });
  }

  /** Öffnet einen Dialog und liefert nur dann etwas, wenn er bestätigt wurde. */
  private frage<T>(dialog: ComponentType<unknown>, titel: string, data?: unknown): Observable<T> {
    return this.dialog
      .open<T>(dialog, { ...DIALOG, data, ariaLabel: this.sprache.t(titel) })
      .closed.pipe(filter((antwort): antwort is NonNullable<typeof antwort> => !!antwort));
  }

  private speichere(anfrage: Observable<MemberAkte>, meldung: string): void {
    anfrage.subscribe((akte) => {
      this.akte.set(akte);
      this.meldung.zeige(meldung);
    });
  }
}
