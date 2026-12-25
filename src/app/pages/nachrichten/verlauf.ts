import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCalendarDays, LucideCalendarX, LucideUser, LucideUserX } from '@lucide/angular';
import { heute } from '../../core/heute';
import { Nachricht, Termin } from '../../core/models';
import { teile } from '../../core/nachrichten';
import { AuthService } from '../../core/services';
import { plusTage } from '../../core/termine';
import { TPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Avatar } from '../../shared/avatar';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { finalize } from 'rxjs';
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

  /** undefined, solange geladen wird. */
  readonly nachrichten = input.required<Nachricht[] | undefined>();

  protected readonly verweisText = verweisText;
  protected readonly zeilen = computed(() => {
    const ich = this.sitzung()?.name;
    return this.nachrichten()?.map((n, i, alle) => ({
      ...n,
      teile: teile(n).map((teil) =>
        typeof teil === 'string' ? { text: teil } : { verweis: teil },
      ),
      eigene: n.von === ich,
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
    const waechst = new ResizeObserver(() => {
      if (this.amEnde) this.host.scrollTop = this.host.scrollHeight;
      else if (this.oben?.zeile.isConnected) {
        // Mit der Breite ändern sich die Umbrüche. Oben steht danach wieder dieselbe Nachricht.
        this.host.scrollTop += this.abstand(this.oben.zeile) - this.oben.abstand;
      }
      this.masse = this.miss();
    });
    afterNextRender(() => {
      waechst.observe(this.host);
      waechst.observe(this.inhalt().nativeElement);
    });
    // Die eigene Nachricht soll nach dem Senden zu sehen sein.
    let letzte: string | undefined;
    effect(() => {
      const zeile = this.zeilen()?.at(-1);
      if (zeile?.eigene && zeile.id !== letzte) this.amEnde = true;
      letzte = zeile?.id;
    });
    inject(DestroyRef).onDestroy(() => waechst.disconnect());
  }

  protected gescrollt(): void {
    const { scrollHeight, scrollTop, clientHeight } = this.host;
    // Hat sich nur die Größe geändert, hat niemand gescrollt.
    const masse = this.miss();
    if (masse === this.masse) {
      this.amEnde = scrollHeight - scrollTop - clientHeight < 8;
      const zeilen = [...this.host.querySelectorAll('li')];
      const zeile = zeilen.find((z) => this.abstand(z) + z.clientHeight > 0);
      this.oben = zeile && { zeile, abstand: this.abstand(zeile) };
    }
    this.masse = masse;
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
