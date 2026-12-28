import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronRight, LucideLayoutDashboard, LucideMessageSquare } from '@lucide/angular';
import { heute } from '../../core/heute';
import { AuthService } from '../../core/services';
import { SatzPipe } from '../../i18n/pipes';
import { SpracheService } from '../../i18n/sprache.service';
import { Kopfleiste } from '../../layout/kopfleiste';
import { NachrichtenStand } from '../../shared/nachrichten-stand';
import { Arbeitstag } from './arbeitstag';

@Component({
  selector: 'app-uebersicht',
  imports: [Kopfleiste, Arbeitstag, SatzPipe, RouterLink, LucideChevronRight, LucideMessageSquare],
  templateUrl: './uebersicht.html',
  styleUrl: './uebersicht.css',
})
export class Uebersicht {
  private readonly sprache = inject(SpracheService);
  private readonly sitzung = inject(AuthService).sitzung;

  protected readonly nachrichten = inject(NachrichtenStand);
  protected readonly icon = LucideLayoutDashboard;
  protected readonly vorname = computed(() => this.sitzung()?.name.split(' ')[0] ?? '');
  /** Die Zahlen mit ihrem Stand stehen unter „Berichte“, hier genügt der Tag. */
  protected readonly tag = computed(() => this.sprache.tagLang(heute()));
}
