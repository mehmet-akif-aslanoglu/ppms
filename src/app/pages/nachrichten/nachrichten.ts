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
  LucideMessageSquare,
  LucidePanelLeftClose,
  LucidePanelLeftOpen,
  LucidePlus,
  LucideUsers,
} from '@lucide/angular';
import {
  EMPTY,
  catchError,
  filter,
  fromEvent,
  map,
  mergeWith,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { heute } from '../../core/heute';
import { Unterhaltung } from '../../core/models';
import { AuthService, NachrichtenService } from '../../core/services';
import { plusTage } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Avatar } from '../../shared/avatar';
import { DIALOG } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { Ungelesen } from '../../shared/ungelesen';
import { NeueUnterhaltung, NeueUnterhaltungDialog } from './neue-unterhaltung-dialog';
import { Schreibfeld } from './schreibfeld';
import { Verlauf } from './verlauf';
import { auszug } from './verweis';

const vorname = (name: string): string => name.split(' ')[0];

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
    Verlauf,
    Schreibfeld,
    TPipe,
    LucidePanelLeftClose,
    LucidePanelLeftOpen,
    LucidePlus,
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
  private readonly ich = inject(AuthService).sitzung()?.name;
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

  /** Lädt auch neu, wenn sich etwas an den Unterhaltungen ändert. */
  protected readonly verlauf = toSignal(
    toObservable(this.offene).pipe(
      switchMap((u) =>
        u
          ? this.nachrichten.nachrichten(u.id).pipe(
              map((nachrichten) => ({ id: u.id, nachrichten })),
              catchError(() => EMPTY),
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
      const letzte = verlauf?.nachrichten.at(-1);
      const offene = this.offene();
      if (!letzte || !offene?.ungelesen || !this.tabSichtbar()) return;
      // Erst wenn die neueste Nachricht wirklich dasteht, und für jede nur einmal.
      if (letzte.id !== offene.letzte?.id || letzte.id === gemeldet) return;
      gemeldet = letzte.id;
      this.nachrichten.gelesen(offene.id, letzte.id).subscribe({
        next: () => this.stand.neuLaden(),
        // Dann bleibt sie ungelesen, bis es beim nächsten Laden klappt.
        error: () => (gemeldet = undefined),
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
    return u.art === 'gruppe' ? u.name : (this.andere(u)[0] ?? '');
  }

  /** Wer dabei ist, nur bei Teams. */
  protected mitglieder(u: Unterhaltung): Text {
    if (u.art === 'alle') return { satz: 'mitarbeiter', werte: { n: u.personen.length } };
    return [this.sprache.t('Du'), ...this.andere(u).map(vorname)].join(', ');
  }

  protected auszug(u: Unterhaltung): string {
    if (!u.letzte) return this.sprache.t('Noch keine Nachrichten');
    const { von } = u.letzte;
    const wer = von === this.ich ? this.sprache.t('Du') : u.art === 'direkt' ? '' : vorname(von);
    return (wer && `${wer}: `) + auszug(u.letzte, (text) => this.sprache.t(text));
  }

  protected zeit({ letzte }: Unterhaltung): string {
    if (!letzte) return '';
    if (letzte.datum === heute()) return letzte.zeit;
    if (letzte.datum === plusTage(heute(), -1)) return this.sprache.t('Gestern');
    return letzte.datum.slice(0, 6);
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
    this.dialog
      .open<NeueUnterhaltung>(NeueUnterhaltungDialog, {
        ...DIALOG,
        autoFocus: 'input',
        ariaLabel: this.sprache.t('Neue Unterhaltung'),
      })
      .closed.pipe(
        filter((neu) => neu !== undefined),
        switchMap(({ personen, name }) => this.nachrichten.beginnen(personen, name)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (neu) => {
          this.stand.nimmAuf(neu);
          this.oeffne(neu.id);
        },
        error: () =>
          this.meldung.zeige('Speichern fehlgeschlagen. Bitte noch einmal versuchen.', 'hinweis'),
      });
  }

  private andere(u: Unterhaltung): string[] {
    return u.personen.filter((p) => p !== this.ich);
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
