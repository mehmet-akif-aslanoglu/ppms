import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  output,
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
import { Nachricht, Termin } from '../../core/models';
import { teile } from '../../core/nachrichten';
import { AuthService, NachrichtenService } from '../../core/services';
import { plusTage } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Avatar } from '../../shared/avatar';
import { DIALOG, RueckfrageDialog } from '../../shared/dialoge';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { filter, finalize, switchMap } from 'rxjs';
import { TerminOeffner } from '../kalender/termin-oeffner';
import { verweisText } from './verweis';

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

  protected readonly verweisText = verweisText;
  protected readonly zeilen = computed(() => {
    const ich = this.sitzung()?.id;
    return this.nachrichten()?.map((n, i, alle) => ({
      ...n,
      teile: teile(n).map((teil) =>
        typeof teil === 'string' ? { text: teil } : { verweis: teil },
      ),
      eigene: n.vonId === ich,
      neuerTag: n.datum !== alle[i - 1]?.datum,
    }));
  });

  private readonly inhalt = viewChild.required<ElementRef<HTMLElement>>('inhalt');
  private amEnde = true;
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
      if (zeile?.eigene && !gesehen.has(zeile.id)) this.amEnde = true;
      for (const { id } of zeilen) gesehen.add(id);
    });
    // Kommen oben ältere dazu, bleibt stehen, was man gerade liest.
    afterRenderEffect(() => {
      this.zeilen();
      this.halte();
    });
    inject(DestroyRef).onDestroy(() => waechst.disconnect());
  }

  protected gescrollt(): void {
    const { scrollHeight, scrollTop, clientHeight } = this.host;
    // Hat sich nur die Größe geändert, hat niemand gescrollt.
    const masse = this.miss();
    if (masse === this.masse) {
      this.amEnde = scrollHeight - scrollTop - clientHeight < 8;
      this.merkeOben();
    }
    this.masse = masse;
  }

  protected ladeAeltere(): void {
    this.merkeOben();
    this.amEnde = false;
    this.aeltere.emit();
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
    if (this.amEnde) this.host.scrollTop = this.host.scrollHeight;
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
