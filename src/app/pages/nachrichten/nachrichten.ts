import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Dialog } from '@angular/cdk/dialog';
import { Router } from '@angular/router';
import {
  LucideArrowDown,
  LucideMessageSquare,
  LucidePanelLeftClose,
  LucidePanelLeftOpen,
  LucidePencil,
  LucidePlus,
  LucideUserPlus,
  LucideUsers,
} from '@lucide/angular';
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  defaultIfEmpty,
  filter,
  fromEvent,
  map,
  mergeWith,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { heute } from '../../core/heute';
import { Nachricht, Unterhaltung } from '../../core/models';
import { AuthService, NachrichtenService } from '../../core/services';
import { plusTage } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Avatar } from '../../shared/avatar';
import { DIALOG } from '../../shared/dialoge';
import { Ladefehler } from '../../shared/ladefehler';
import { MeldungService } from '../../shared/meldung';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { Ungelesen } from '../../shared/ungelesen';
import { NeueUnterhaltungDialog, UnterhaltungDaten, dialogTitel } from './neue-unterhaltung-dialog';
import { Schreibfeld } from './schreibfeld';
import { Verlauf } from './verlauf';
import { auszug, kurzesDatum } from './verweis';

const vorname = (name: string): string => name.split(' ')[0];

/** So viele Nachrichten stehen am Anfang da, und so viele kommen mit „Ältere anzeigen“ dazu. */
const SCHRITT = 100;
/** Mehr liefert der Server nicht. */
const HOECHSTENS = 10_000;

interface Geladen {
  id: string;
  /** undefined, wenn es sich nicht laden ließ. */
  nachrichten: Nachricht[] | undefined;
  weitere: boolean;
}

/**
 * So viele Nachrichten sind seit dem letzten Laden dazugekommen. Ebenso viele ältere würden sonst
 * oben wegfallen, auch wenn gerade jemand dort liest.
 */
function dazugekommen(
  bisher: Nachricht[] | undefined,
  neu: Geladen | { nachrichten: Nachricht[]; weitere: boolean },
): number {
  const letzte = bisher?.at(-1);
  const stelle =
    letzte && neu.nachrichten ? neu.nachrichten.findIndex((n) => n.id === letzte.id) : -1;
  return neu.weitere && stelle >= 0 ? neu.nachrichten!.length - 1 - stelle : 0;
}

/**
 * Chat zwischen den Mitarbeiter:innen. Am Computer stehen Liste und Unterhaltung nebeneinander,
 * am Handy ist immer nur eines davon zu sehen. Welche offen ist, steht in der Adresse (?chat=…).
 */
@Component({
  selector: 'app-nachrichten',
  imports: [
    Kopfleiste,
    Avatar,
    Ungelesen,
    Ladefehler,
    Verlauf,
    Schreibfeld,
    TPipe,
    LucideArrowDown,
    LucidePanelLeftClose,
    LucidePanelLeftOpen,
    LucidePencil,
    LucidePlus,
    LucideUserPlus,
    LucideUsers,
  ],
  host: {
    '[class.im-chat]': 'handy() && offene()',
    '[style.--sichtbar]': 'sichtbar()?.hoehe',
    '[style.--oben]': 'sichtbar()?.oben',
  },
  templateUrl: './nachrichten.html',
  styleUrl: './nachrichten.css',
})
export class Nachrichten {
  private readonly nachrichten = inject(NachrichtenService);
  private readonly dialog = inject(Dialog);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly meldung = inject(MeldungService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly sprache = inject(SpracheService);
  private readonly ich = inject(AuthService).sitzung()?.id;
  protected readonly stand = inject(NachrichtenStand);

  /** Die id der offenen Unterhaltung, aus der Adresse. */
  readonly chat = input<string>();

  protected readonly icon = LucideMessageSquare;

  /** Auch ein Handy im Querformat zählt dazu, dort fehlt die Höhe. Gleiche Grenzen wie im CSS. */
  protected readonly handy = passt('(max-width: 767px), (max-height: 539px)');

  /** Im Hintergrund liest niemand mit. */
  private readonly tabSichtbar = toSignal(
    fromEvent(document, 'visibilitychange').pipe(
      startWith(null),
      map(() => document.visibilityState === 'visible'),
    ),
  );

  /** Die Bildschirmtastatur verkleinert nur diesen Bereich, nicht die Seite. */
  protected readonly sichtbar = toSignal(
    sichtbarerBereich().pipe(
      // Beim Vergrößern mit zwei Fingern bleibt die Seite, wie sie ist.
      filter((v) => v.scale === 1),
      map((v) => ({ hoehe: `${v.height}px`, oben: `${v.offsetTop}px` })),
    ),
  );

  protected readonly offene = computed(() =>
    this.stand.unterhaltungen()?.find((u) => u.id === this.chat()),
  );
  protected readonly gruppen = computed(() => {
    const alle = this.stand.unterhaltungen() ?? [];
    return [
      { titel: 'Team', unterhaltungen: alle.filter((u) => u.art !== 'direkt') },
      { titel: 'Direktnachrichten', unterhaltungen: alle.filter((u) => u.art === 'direkt') },
    ];
  });

  /** Wie viele Nachrichten der offenen Unterhaltung zu sehen sein sollen. */
  private wunsch = { id: '', anzahl: SCHRITT };
  private geladen?: Geladen;
  /** Noch einmal laden. false: Jemand hat es ausgelöst, dann mit Meldung bei einem Ausfall. */
  protected readonly anstoss = new Subject<boolean>();

  /** Lädt auch neu, wenn sich etwas an den Unterhaltungen ändert. */
  protected readonly verlauf = toSignal(
    toObservable(this.offene).pipe(
      switchMap((u) =>
        u
          ? this.anstoss.pipe(
              startWith(true),
              switchMap((leise) => this.lade(u.id, leise)),
            )
          : of(undefined),
      ),
    ),
  );

  private readonly chatname = viewChild<ElementRef<HTMLElement>>('chatname');
  private readonly schreibfeld = viewChild(Schreibfeld);

  constructor() {
    // Am Computer ist immer etwas offen: die neueste Unterhaltung, in der nichts ungelesen ist.
    // Sonst würde etwas als gelesen gelten, das niemand angeklickt hat.
    effect(() => {
      const alle = this.stand.unterhaltungen();
      if (this.offene() || this.handy()) return;
      const erste = alle?.find((u) => !u.ungelesen);
      if (!erste) return;
      this.router.navigate(['/nachrichten'], { queryParams: { chat: erste.id }, replaceUrl: true });
    });

    let gemeldet: string | undefined;
    effect(() => {
      const verlauf = this.verlauf();
      const letzte = verlauf?.nachrichten?.at(-1);
      const offene = this.offene();
      if (!letzte || !offene?.ungelesen || !this.tabSichtbar()) return;
      // Erst wenn die neueste Nachricht wirklich dasteht, und für jede nur einmal.
      if (letzte.id !== offene.letzte?.id || letzte.id === gemeldet) return;
      gemeldet = letzte.id;
      this.nachrichten
        .gelesen(offene.id, letzte.id)
        .pipe(
          map(() => true),
          defaultIfEmpty(false),
          catchError(() => of(false)),
        )
        .subscribe((gelungen) => {
          // Sonst bleibt sie ungelesen, bis es beim nächsten Laden klappt.
          if (gelungen) this.stand.neuLaden();
          else gemeldet = undefined;
        });
    });

    // Am Handy zurück in der Liste: Der Fokus kommt wieder auf die Unterhaltung, die offen war.
    let vorher: string | undefined;
    effect(() => {
      const chat = this.chat();
      if (!chat && vorher && this.handy()) this.fokussiere(`#chat-${vorher}`);
      vorher = chat;
    });
  }

  protected name(u: Unterhaltung): string {
    if (u.art === 'alle') return this.sprache.t('Alle');
    return u.art === 'gruppe' ? u.name : (this.andere(u)[0]?.name ?? '');
  }

  /** Wer dabei ist, nur bei Teams. */
  protected mitglieder(u: Unterhaltung): Text {
    if (u.art === 'alle') return { satz: 'mitarbeiter', werte: { n: u.personen.length } };
    return [this.sprache.t('Du'), ...this.andere(u).map((p) => vorname(p.name))].join(', ');
  }

  protected auszug(u: Unterhaltung): string {
    const t = (text: string) => this.sprache.t(text);
    const entwurf = this.stand.entwuerfe().get(u.id);
    if (entwurf?.text.trim() && u.id !== this.offene()?.id) {
      return this.sprache.satz('entwurf', { text: auszug(entwurf, t) });
    }
    if (!u.letzte) return this.sprache.t('Noch keine Nachrichten');
    const { vonId, von } = u.letzte;
    const wer = vonId === this.ich ? this.sprache.t('Du') : u.art === 'direkt' ? '' : vorname(von);
    return (wer && `${wer}: `) + auszug(u.letzte, t);
  }

  protected zeit({ letzte }: Unterhaltung): string {
    if (!letzte) return '';
    if (letzte.datum === heute()) return letzte.zeit;
    if (letzte.datum === plusTage(heute(), -1)) return this.sprache.t('Gestern');
    return kurzesDatum(letzte.datum, this.sprache);
  }

  protected async oeffne(id: string): Promise<void> {
    await this.router.navigate(['/nachrichten'], { queryParams: { chat: id } });
    afterNextRender(
      () => {
        if (this.handy()) this.chatname()?.nativeElement.focus({ preventScroll: true });
        else this.schreibfeld()?.fokussiere();
      },
      { injector: this.injector },
    );
  }

  protected neueUnterhaltung(): void {
    this.dialogFuer({
      speichern: (personen, name) => this.mitMeldung(this.nachrichten.beginnen(personen, name)),
    }).subscribe((neu) => {
      if (!neu) return;
      this.stand.nimmAuf(neu);
      this.oeffne(neu.id);
    });
  }

  /** Alle in der Gruppe dürfen Personen hinzufügen. Der Dialog zeigt nur, was man darf. */
  protected gruppeAendern(gruppe: Unterhaltung): void {
    const vorher = { name: gruppe.name, personen: gruppe.personen.map((p) => p.id) };
    this.dialogFuer({
      gruppe,
      speichern: (andere, name) => {
        const neu = { name, personen: [this.ich!, ...andere] };
        return this.mitMeldung(this.nachrichten.aendern(gruppe.id, vorher, neu));
      },
      // Auch nach „Abbrechen“: Hat jemand anderer etwas geändert, steht danach der neue Stand da.
    }).subscribe(() => this.stand.neuLaden());
  }

  protected aeltere(): void {
    const da = this.verlauf()?.nachrichten?.length ?? 0;
    // Fehlt noch etwas vom letzten Mal, wird nur noch einmal geladen.
    if (da >= this.wunsch.anzahl) {
      this.wunsch.anzahl = Math.min(this.wunsch.anzahl + SCHRITT, HOECHSTENS);
    }
    this.anstoss.next(false);
  }

  private lade(id: string, leise: boolean): Observable<Geladen> {
    if (this.wunsch.id !== id) this.wunsch = { id, anzahl: SCHRITT };
    const bisher = this.geladen?.id === id ? this.geladen : undefined;
    const hole = () => this.nachrichten.nachrichten(id, this.wunsch.anzahl, leise);
    return hole().pipe(
      switchMap((liste) => {
        const neue = dazugekommen(bisher?.nachrichten, liste);
        if (!neue) return of(liste);
        this.wunsch.anzahl = Math.min(this.wunsch.anzahl + neue, HOECHSTENS);
        return hole().pipe(defaultIfEmpty(liste));
      }),
      map((liste) => (this.geladen = { id, ...liste })),
      // Ein fehlgeschlagener Aufruf endet ohne Wert.
      defaultIfEmpty(null),
      catchError(() => of(null)),
      // Bei einem Ausfall bleibt stehen, was schon da war.
      map((neu) => neu ?? bisher ?? { id, nachrichten: undefined, weitere: false }),
    );
  }

  private dialogFuer(data: UnterhaltungDaten): Observable<Unterhaltung | undefined> {
    return this.dialog
      .open<Unterhaltung>(NeueUnterhaltungDialog, {
        ...DIALOG,
        autoFocus: 'input',
        ariaLabel: this.sprache.t(dialogTitel(data.gruppe)),
        data,
      })
      .closed.pipe(takeUntilDestroyed(this.destroyRef));
  }

  private mitMeldung<T>(anfrage: Observable<T>): Observable<T> {
    return anfrage.pipe(
      catchError(() => {
        this.meldung.zeige('Speichern fehlgeschlagen. Bitte noch einmal versuchen.', 'hinweis');
        return EMPTY;
      }),
    );
  }

  private andere(u: Unterhaltung) {
    return u.personen.filter((p) => p.id !== this.ich);
  }

  private fokussiere(wer: string): void {
    afterNextRender(() => this.host.querySelector<HTMLElement>(wer)?.focus(), {
      injector: this.injector,
    });
  }
}

/** Ob die Bedingung gerade gilt. */
function passt(bedingung: string) {
  const abfrage = window.matchMedia(bedingung);
  return toSignal(fromEvent(abfrage, 'change').pipe(map(() => abfrage.matches)), {
    initialValue: abfrage.matches,
  });
}

function sichtbarerBereich() {
  const bereich = window.visualViewport;
  if (!bereich) return EMPTY;
  return fromEvent(bereich, 'resize').pipe(
    mergeWith(fromEvent(bereich, 'scroll')),
    startWith(null),
    map(() => bereich),
  );
}
