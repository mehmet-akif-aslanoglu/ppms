import { Component, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideLogOut, LucidePalette, LucideSearch } from '@lucide/angular';
import { filter, startWith, switchMap } from 'rxjs';
import { AuthService, MemberService } from '../core/services';
import { TPipe, ZahlPipe } from '../i18n/pipes';
import { Avatar } from '../shared/avatar';
import { NachrichtenStand } from '../shared/nachrichten-stand';
import { Sprachumschalter } from '../shared/sprachumschalter';
import { Ungelesen } from '../shared/ungelesen';
import { DarstellungAuswahl } from './darstellung-auswahl';
import { aktiverMenuepunkt, MENUE } from './menuepunkte';

@Component({
  selector: 'app-seitenmenue',
  imports: [
    RouterLink,
    TPipe,
    ZahlPipe,
    Avatar,
    Sprachumschalter,
    Ungelesen,
    LucideDynamicIcon,
    LucideSearch,
    LucideLogOut,
    LucidePalette,
  ],
  templateUrl: './seitenmenue.html',
  styleUrl: './seitenmenue.css',
})
export class Seitenmenue {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly members = inject(MemberService);

  /** Jemand hat auf „Mitglied suchen“ geklickt. */
  readonly suchen = output();

  protected readonly darstellung = inject(DarstellungAuswahl);
  protected readonly stand = inject(NachrichtenStand);
  protected readonly menue = MENUE;
  protected readonly aktiv = aktiverMenuepunkt();
  protected readonly sitzung = this.auth.sitzung;
  protected readonly istMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

  /** Nach jedem Seitenwechsel neu geholt, damit neue und gelöschte Mitglieder mitzählen. */
  protected readonly anzahl = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      switchMap(() => this.members.count()),
    ),
  );

  /** Erst die Seite verlassen: Bei ungespeicherten Änderungen kann man dort noch abbrechen. */
  protected async abmelden(): Promise<void> {
    if (await this.router.navigateByUrl('/login')) this.auth.logout().subscribe();
  }
}
