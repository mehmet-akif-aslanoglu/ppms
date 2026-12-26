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
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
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
import { AuthService } from '../../core/services';
import { plusTage } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Avatar } from '../../shared/avatar';
import { Ladefehler } from '../../shared/ladefehler';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { finalize } from 'rxjs';
import { TerminOeffner } from '../kalender/termin-oeffner';
import { verweisText } from './verweis';

/** Die Nachrichten einer Unterhaltung, die neueste unten. */
@Component({
  selector: 'app-verlauf',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    TPipe,
    Avatar,
    Ladefehler,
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
  protected readonly sprache = inject(SpracheService);

  /** undefined, solange geladen wird, null bei einem Ausfall. */
  readonly nachrichten = input.required<Nachricht[] | null | undefined>();
  /** Es gibt noch ältere. */
  readonly mehr = input(false);
  /** Auch Nachrichten anderer lassen sich löschen. */
  readonly fremdeLoeschbar = input(false);
  readonly aeltere = output();
  readonly loeschen = output<Nachricht>();
  readonly nochmal = output();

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
    const waechst = new ResizeObserver(() => this.halte());
    afterNextRender(() => {
      waechst.observe(this.host);
      waechst.observe(this.inhalt().nativeElement);
    });
    // Kommt oben etwas dazu und fällt anderswo etwas weg, bleibt die Höhe vielleicht gleich.
    afterRenderEffect(() => {
      this.zeilen();
      untracked(() => this.halte());
    });
    // Die eigene Nachricht soll nach dem Senden zu sehen sein.
    let vorhanden = new Set<string>();
    effect(() => {
      const zeilen = this.zeilen() ?? [];
      const letzte = zeilen.at(-1);
      // Wird die letzte gelöscht, ist die davor nicht neu.
      if (letzte?.eigene && !vorhanden.has(letzte.id)) this.amEnde = true;
      vorhanden = new Set(zeilen.map((z) => z.id));
    });
    inject(DestroyRef).onDestroy(() => waechst.disconnect());
  }

  protected gescrollt(): void {
    const { scrollHeight, scrollTop, clientHeight } = this.host;
    // Hat sich nur die Größe geändert, hat niemand gescrollt.
    const masse = this.miss();
    if (masse === this.masse) {
      this.amEnde = scrollHeight - scrollTop - clientHeight < 8;
      // Nur Nachrichten: Die Zeile mit dem Tag kann beim Nachladen verschwinden.
      const zeilen = [...this.host.querySelectorAll('li.nachricht')];
      this.merke(zeilen.find((z) => this.abstand(z) + z.clientHeight > 0));
    }
    this.masse = masse;
  }

  protected zeigeAeltere(): void {
    this.amEnde = false;
    this.merke(this.host.querySelector('li.nachricht') ?? undefined);
    // Der Knopf kann gleich verschwinden.
    this.host.focus({ preventScroll: true });
    this.aeltere.emit();
  }

  /** Wer am Ende ist, bleibt dort, auch wenn eine Nachricht dazukommt oder das Eingabefeld wächst. */
  private halte(): void {
    if (this.amEnde) this.host.scrollTop = this.host.scrollHeight;
    else if (this.oben?.zeile.isConnected) {
      // Mit der Breite ändern sich die Umbrüche. Oben steht danach wieder dieselbe Nachricht.
      this.host.scrollTop += this.abstand(this.oben.zeile) - this.oben.abstand;
    }
    this.masse = this.miss();
  }

  private merke(zeile: Element | undefined): void {
    this.oben = zeile && { zeile, abstand: this.abstand(zeile) };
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

  private abstand(zeile: Element): number {
    return zeile.getBoundingClientRect().top - this.host.getBoundingClientRect().top;
  }

  private miss(): string {
    return `${this.host.scrollHeight} ${this.host.clientHeight}`;
  }
}
