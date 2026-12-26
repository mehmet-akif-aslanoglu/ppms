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
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Dialog } from '@angular/cdk/dialog';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { Router } from '@angular/router';
import {
  LucideEllipsis,
  LucideLogOut,
  LucideMessageSquare,
  LucidePanelLeftClose,
  LucidePanelLeftOpen,
  LucidePencil,
  LucidePlus,
  LucideUsers,
} from '@lucide/angular';
import {
  EMPTY,
  catchError,
  defaultIfEmpty,
  filter,
  finalize,
  fromEvent,
  map,
  mergeWith,
  of,
  scan,
  startWith,
  switchMap,
  throwIfEmpty,
} from 'rxjs';
import { heute } from '../../core/heute';
import { Nachricht, Unterhaltung, Verlaufsteil } from '../../core/models';
import { AuthService, NachrichtenService } from '../../core/services';
import { plusTage } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService, Text } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { Avatar } from '../../shared/avatar';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { Ladefehler } from '../../shared/ladefehler';
import { MeldungService } from '../../shared/meldung';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { Ungelesen } from '../../shared/ungelesen';
import { Schreibfeld } from './schreibfeld';
import { UnterhaltungDialog } from './unterhaltung-dialog';
import { Verlauf } from './verlauf';
import { auszug } from './verweis';

const vorname = (name: string): string => name.split(' ')[0];

/** So viele Nachrichten werden zuerst geladen und mit „Ältere anzeigen“ dazu. */
const SEITE = 100;

interface Geladen {
  id: string;
  anzahl: number;
  /** null bei einem Ausfall ohne Daten. */
  teil: Verlaufsteil | null;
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
    Verlauf,
    Schreibfeld,
    TPipe,
    Ladefehler,
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    LucideEllipsis,
    LucideLogOut,
    LucidePanelLeftClose,
    LucidePanelLeftOpen,
    LucidePencil,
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
  private readonly sitzung = inject(AuthService).sitzung();
  private readonly ich = this.sitzung?.id;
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

  /** Nachrichten anderer löscht nur, wer das Recht dazu hat, und nie in Direktnachrichten. */
  protected readonly darfFremdeLoeschen = computed(
    () => this.offene()?.art !== 'direkt' && !!this.sitzung?.rechte.includes('fremdes_loeschen'),
  );

  /** Beginnt bei jeder Unterhaltung wieder von vorne. */
  private readonly anzahl = linkedSignal({ source: this.chat, computation: () => SEITE });
  private readonly versuch = signal(0);
  private aeltereVerlangt = false;

  /** Lädt auch neu, wenn sich etwas an den Unterhaltungen ändert. */
  protected readonly verlauf = toSignal(
    toObservable(
      computed(() => ({ u: this.offene(), anzahl: this.anzahl(), versuch: this.versuch() })),
    ).pipe(
      switchMap(({ u, anzahl }) =>
        u
          ? this.nachrichten.nachrichten(u.id, anzahl).pipe(
              defaultIfEmpty(null),
              catchError(() => of(null)),
              map((teil): Geladen => ({ id: u.id, anzahl, teil })),
            )
          : of(undefined),
      ),
      // Bei einem Ausfall bleibt stehen, was schon da ist.
      scan((vorher: Geladen | undefined, neu: Geladen | undefined) => {
        const verlangt = this.aeltereVerlangt;
        this.aeltereVerlangt = false;
        if (!neu || neu.teil || vorher?.id !== neu.id || !vorher.teil) return neu;
        if (verlangt) this.meldung.zeige('Das konnte nicht geladen werden.', 'hinweis');
        return vorher;
      }, undefined),
    ),
  );

  /** Der Verlauf der offenen Unterhaltung. undefined, solange geladen wird. */
  protected readonly geladen = computed(() => {
    const verlauf = this.verlauf();
    return verlauf && verlauf.id === this.offene()?.id ? verlauf : undefined;
  });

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
      const letzte = this.geladen()?.teil?.nachrichten.at(-1);
      const offene = this.offene();
      if (!letzte || !offene?.ungelesen || !this.tabSichtbar()) return;
      // Erst wenn die neueste Nachricht wirklich dasteht, und für jede nur einmal.
      if (letzte.id !== offene.letzte?.id || letzte.id === gemeldet) return;
      gemeldet = letzte.id;
      this.nachrichten
        .gelesen(offene.id, letzte.id)
        // Mit Backend endet ein Ausfall ohne Wert, ohne Fehler.
        .pipe(throwIfEmpty())
        .subscribe({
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
    const { von, vonId } = u.letzte;
    const wer = vonId === this.ich ? this.sprache.t('Du') : u.art === 'direkt' ? '' : vorname(von);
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
    this.dialogFuer(null, 'Neue Unterhaltung').subscribe((neu) => {
      if (!neu) return this.stand.neuLaden();
      this.stand.nimmAuf(neu);
      this.oeffne(neu.id);
    });
  }

  protected bearbeite(gruppe: Unterhaltung): void {
    // Auch nach „Abbrechen“ neu laden: Wurde etwas abgelehnt, steht danach der neue Stand da.
    this.dialogFuer(gruppe, 'Gruppe bearbeiten').subscribe((neu) =>
      neu ? this.stand.nimmAuf(neu) : this.stand.neuLaden(),
    );
  }

  protected aeltere(anzahl: number): void {
    this.aeltereVerlangt = true;
    this.anzahl.set(anzahl + SEITE);
    this.versuch.update((n) => n + 1);
  }

  protected nochmal(): void {
    this.versuch.update((n) => n + 1);
  }

  protected loesche(unterhaltung: string, { id, vonId, von }: Nachricht): void {
    this.frage({
      titel: 'Nachricht löschen?',
      text:
        vonId === this.ich
          ? 'Die Nachricht verschwindet bei allen.'
          : { satz: 'fremdeNachrichtLoeschenFrage', werte: { name: von } },
      knopf: 'Löschen',
    })
      .pipe(
        switchMap(() =>
          this.nachrichten.loeschen(unterhaltung, id).pipe(finalize(() => this.stand.neuLaden())),
        ),
      )
      .subscribe();
  }

  protected verlasse({ id, personen }: Unterhaltung): void {
    this.frage({
      titel: 'Gruppe verlassen?',
      text:
        personen.length > 1
          ? 'Du siehst die Gruppe und ihre Nachrichten dann nicht mehr. Zurück kommst du nur, wenn dich jemand wieder hinzufügt.'
          : 'Du bist die letzte Person. Die Gruppe und ihre Nachrichten werden gelöscht.',
      knopf: 'Verlassen',
    })
      .pipe(switchMap(() => this.nachrichten.verlassen(id)))
      .subscribe(() => {
        // Zuerst weg aus der Liste, sonst würde ihr Verlauf noch einmal geladen.
        this.stand.entferne(id);
        if (this.handy()) this.router.navigate(['/nachrichten'], { replaceUrl: true });
      });
  }

  /** Liefert nur dann etwas, wenn bestätigt wurde. */
  private frage(frage: Rueckfrage) {
    return this.dialog
      .open<boolean>(RueckfrageDialog, {
        ...DIALOG,
        ariaLabel: this.sprache.t(frage.titel),
        data: frage,
      })
      .closed.pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef));
  }

  private dialogFuer(gruppe: Unterhaltung | null, titel: string) {
    return this.dialog
      .open<Unterhaltung>(UnterhaltungDialog, {
        ...DIALOG,
        autoFocus: 'input',
        ariaLabel: this.sprache.t(titel),
        data: gruppe,
      })
      .closed.pipe(takeUntilDestroyed(this.destroyRef));
  }

  private andere(u: Unterhaltung): string[] {
    return u.personen.filter((p) => p.id !== this.ich).map((p) => p.name);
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
