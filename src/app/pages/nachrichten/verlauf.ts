import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { RouterLink } from '@angular/router';
import {
  LucideCalendarDays,
  LucideCalendarX,
  LucideTrash2,
  LucideUser,
  LucideUserX,
} from '@lucide/angular';
import { heute } from '../../core/heute';
import { Nachricht, Termin, Verweis } from '../../core/models';
import { teile } from '../../core/nachrichten';
import { AuthService, NachrichtenService } from '../../core/services';
import { minuten, plusTage } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Avatar } from '../../shared/avatar';
import { DIALOG, RueckfrageDialog } from '../../shared/dialoge';
import { fokusAuf } from '../../shared/fokus';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { filter, finalize, switchMap } from 'rxjs';
import { TerminOeffner } from '../kalender/termin-oeffner';
import { verweisText } from './verweis';

/** So viele Minuten später gehört eine Nachricht noch zur vorigen derselben Person. */
const FOLGE_MINUTEN = 5;

const gehoertZu = (n: Nachricht, vorige: Nachricht | undefined): boolean =>
  vorige?.vonId === n.vonId &&
  vorige.datum === n.datum &&
  minuten(n.zeit) - minuten(vorige.zeit) <= FOLGE_MINUTEN;

/** Die Nachrichten einer Unterhaltung, die neueste unten. */
@Component({
  selector: 'app-verlauf',
  imports: [
    RouterLink,
    TPipe,
    Avatar,
    LucideCalendarDays,
    LucideCalendarX,
    LucideTrash2,
    LucideUser,
    LucideUserX,
  ],
  host: {
    tabindex: '0',
    role: 'region',
    '[attr.aria-label]': "sprache.t('Nachrichten')",
    '(scroll)': 'gescrollt()',
  },
  templateUrl: './verlauf.html',
  styleUrls: ['./verlauf.css', './verweis.css'],
})
export class Verlauf {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly oeffner = inject(TerminOeffner);
  private readonly stand = inject(NachrichtenStand);
  private readonly sitzung = inject(AuthService).sitzung;
  private readonly dialog = inject(Dialog);
  private readonly service = inject(NachrichtenService);
  protected readonly sprache = inject(SpracheService);

  /** undefined, solange geladen wird. */
  readonly nachrichten = input.required<Nachricht[] | undefined>();
  /** Es gibt noch ältere. */
  readonly weitere = input(false);
  readonly aeltere = output<void>();

  protected readonly verweisText = (v: Verweis) => verweisText(v, this.sprache);
  protected readonly zeilen = computed(() => {
    const ich = this.sitzung()?.id;
    return this.nachrichten()?.map((n, i, alle) => ({
      ...n,
      teile: teile(n).map((teil) =>
        typeof teil === 'string' ? { text: teil } : { verweis: teil },
      ),
      eigene: n.vonId === ich,
      neuerTag: n.datum !== alle[i - 1]?.datum,
      /** Name und Bild stehen schon bei der Nachricht davor. */
      folge: gehoertZu(n, alle[i - 1]),
    }));
  });

  private readonly inhalt = viewChild.required<ElementRef<HTMLElement>>('inhalt');
  private readonly injector = inject(Injector);
  private readonly _amEnde = signal(true);
  readonly amEnde = this._amEnde.asReadonly();
  /** Unten kam etwas dazu, während jemand weiter oben liest. */
  readonly neues = signal(false);
  /** Die Zeile am oberen Rand, solange jemand weiter oben liest. */
  private oben?: { zeile: Element; abstand: number };
  private masse = '';

  constructor() {
    // Wer am Ende ist, bleibt dort, auch wenn eine Nachricht dazukommt oder das Eingabefeld wächst.
    const waechst = new ResizeObserver(() => this.halte());
    afterNextRender(() => {
      waechst.observe(this.host);
      waechst.observe(this.inhalt().nativeElement);
    });
    // Die eigene Nachricht soll nach dem Senden zu sehen sein. Wird eine gelöscht, ist die davor
    // nicht neu.
    const gesehen = new Set<string>();
    effect(() => {
      const zeilen = this.zeilen() ?? [];
      const zeile = zeilen.at(-1);
      if (zeile && !gesehen.has(zeile.id)) {
        if (zeile.eigene) this.setzeAmEnde(true);
        else if (!untracked(this._amEnde)) this.neues.set(true);
      }
      for (const { id } of zeilen) gesehen.add(id);
    });
    // Kommen oben ältere dazu, bleibt stehen, was man gerade liest.
    afterRenderEffect(() => {
      this.zeilen();
      untracked(() => this.halte());
    });
    inject(DestroyRef).onDestroy(() => waechst.disconnect());
  }

  protected gescrollt(): void {
    const { scrollHeight, scrollTop, clientHeight } = this.host;
    // Hat sich nur die Größe geändert, hat niemand gescrollt.
    const masse = this.miss();
    if (masse === this.masse) {
      this.setzeAmEnde(scrollHeight - scrollTop - clientHeight < 8);
      this.merkeOben();
    }
    this.masse = masse;
  }

  protected ladeAeltere(): void {
    this.merkeOben();
    this.setzeAmEnde(false);
    this.aeltere.emit();
  }

  nachUnten(): void {
    this.setzeAmEnde(true);
    this.halte();
    // Der Knopf dafür ist danach weg.
    fokusAuf(this.injector, () => this.host);
  }

  private setzeAmEnde(amEnde: boolean): void {
    this._amEnde.set(amEnde);
    if (amEnde) this.neues.set(false);
  }

  /** Die angetippte eigene Nachricht, bei ihr steht „Löschen“. */
  protected readonly gewaehlt = signal('');

  protected tippeAn(e: MouseEvent, { id, eigene }: { id: string; eigene: boolean }): void {
    // Ein Termin oder Mitglied öffnet sich, und markierter Text soll markiert bleiben.
    if (!eigene || (e.target as Element).closest('a, button') || getSelection()?.toString()) return;
    this.gewaehlt.update((bisher) => (bisher === id ? '' : id));
  }

  protected loeschen({ id }: Nachricht): void {
    this.dialog
      .open<boolean>(RueckfrageDialog, {
        ...DIALOG,
        role: 'alertdialog',
        ariaLabel: this.sprache.t('Nachricht löschen?'),
        data: {
          titel: 'Nachricht löschen?',
          text: 'Die Nachricht wird für alle gelöscht.',
          knopf: 'Löschen',
        },
      })
      .closed.pipe(
        filter((ja) => ja === true),
        // Auch wenn es sie schon nicht mehr gibt, steht danach der neue Stand da.
        switchMap(() => this.service.loeschen(id).pipe(finalize(() => this.stand.neuLaden()))),
      )
      // Der Knopf ist mit der Nachricht weg.
      .subscribe(() => this.host.focus());
  }

  protected tag(datum: string): string {
    if (datum === heute()) return this.sprache.t('Heute');
    if (datum === plusTage(heute(), -1)) return this.sprache.t('Gestern');
    return this.sprache.tagKurz(datum);
  }

  protected oeffne(termin: Termin): void {
    this.oeffner
      .oeffne((aktionen) => aktionen.bearbeiten(termin))
      // Auch nach „Abbrechen“: Wurde etwas abgelehnt, steht danach der neue Stand da.
      .pipe(finalize(() => this.stand.neuLaden()))
      .subscribe();
  }

  /** Bleibt am Ende, oder bei der Nachricht, die oben steht. */
  private halte(): void {
    if (this._amEnde()) this.host.scrollTop = this.host.scrollHeight;
    else if (this.oben?.zeile.isConnected) {
      this.host.scrollTop += this.abstand(this.oben.zeile) - this.oben.abstand;
    }
    this.masse = this.miss();
  }

  /** Nur Nachrichten: Die Zeile mit dem Tag kann wegfallen, wenn ältere dazukommen. */
  private merkeOben(): void {
    const zeilen = [...this.host.querySelectorAll('li.nachricht')];
    const zeile = zeilen.find((z) => this.abstand(z) + z.clientHeight > 0);
    this.oben = zeile && { zeile, abstand: this.abstand(zeile) };
  }

  private abstand(zeile: Element): number {
    return zeile.getBoundingClientRect().top - this.host.getBoundingClientRect().top;
  }

  private miss(): string {
    return `${this.host.scrollHeight} ${this.host.clientHeight}`;
  }
}
